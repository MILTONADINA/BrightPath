//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/approver_nomination_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'approver_nomination_page_dto.g.dart';

/// ApproverNominationPageDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class ApproverNominationPageDto
    implements
        Built<ApproverNominationPageDto, ApproverNominationPageDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  ApproverNominationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<ApproverNominationDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ApproverNominationPageDto._();

  factory ApproverNominationPageDto(
          [void updates(ApproverNominationPageDtoBuilder b)]) =
      _$ApproverNominationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApproverNominationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApproverNominationPageDto> get serializer =>
      _$ApproverNominationPageDtoSerializer();
}

class _$ApproverNominationPageDtoSerializer
    implements PrimitiveSerializer<ApproverNominationPageDto> {
  @override
  final Iterable<Type> types = const [
    ApproverNominationPageDto,
    _$ApproverNominationPageDto
  ];

  @override
  final String wireName = r'ApproverNominationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApproverNominationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(ApproverNominationPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ApproverNominationDto)]),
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
    ApproverNominationPageDto object, {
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
    required ApproverNominationPageDtoBuilder result,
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
                const FullType(ApproverNominationPageDtoPaginationEnum),
          ) as ApproverNominationPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(ApproverNominationDto)]),
          ) as BuiltList<ApproverNominationDto>;
          result.items.replace(valueDes);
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
  ApproverNominationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApproverNominationPageDtoBuilder();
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

class ApproverNominationPageDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ApproverNominationPageDtoPaginationEnum LIVE_KEYSET =
      _$approverNominationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ApproverNominationPageDtoPaginationEnum> get serializer =>
      _$approverNominationPageDtoPaginationEnumSerializer;

  const ApproverNominationPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<ApproverNominationPageDtoPaginationEnum> get values =>
      _$approverNominationPageDtoPaginationEnumValues;
  static ApproverNominationPageDtoPaginationEnum valueOf(String name) =>
      _$approverNominationPageDtoPaginationEnumValueOf(name);
}
