//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_linkage_proposal_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_linkage_proposal_page_dto.g.dart';

/// EmploymentLinkageProposalPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class EmploymentLinkageProposalPageDto
    implements
        Built<EmploymentLinkageProposalPageDto,
            EmploymentLinkageProposalPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  EmploymentLinkageProposalPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<EmploymentLinkageProposalItemDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  EmploymentLinkageProposalPageDto._();

  factory EmploymentLinkageProposalPageDto(
          [void updates(EmploymentLinkageProposalPageDtoBuilder b)]) =
      _$EmploymentLinkageProposalPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentLinkageProposalPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentLinkageProposalPageDto> get serializer =>
      _$EmploymentLinkageProposalPageDtoSerializer();
}

class _$EmploymentLinkageProposalPageDtoSerializer
    implements PrimitiveSerializer<EmploymentLinkageProposalPageDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentLinkageProposalPageDto,
    _$EmploymentLinkageProposalPageDto
  ];

  @override
  final String wireName = r'EmploymentLinkageProposalPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentLinkageProposalPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(EmploymentLinkageProposalPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(EmploymentLinkageProposalItemDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentLinkageProposalPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentLinkageProposalPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(EmploymentLinkageProposalPageDtoPaginationEnum),
          ) as EmploymentLinkageProposalPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(EmploymentLinkageProposalItemDto)]),
          ) as BuiltList<EmploymentLinkageProposalItemDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentLinkageProposalPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentLinkageProposalPageDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class EmploymentLinkageProposalPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EmploymentLinkageProposalPageDtoPaginationEnum LIVE_KEYSET =
      _$employmentLinkageProposalPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<EmploymentLinkageProposalPageDtoPaginationEnum>
      get serializer =>
          _$employmentLinkageProposalPageDtoPaginationEnumSerializer;

  const EmploymentLinkageProposalPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<EmploymentLinkageProposalPageDtoPaginationEnum> get values =>
      _$employmentLinkageProposalPageDtoPaginationEnumValues;
  static EmploymentLinkageProposalPageDtoPaginationEnum valueOf(String name) =>
      _$employmentLinkageProposalPageDtoPaginationEnumValueOf(name);
}
