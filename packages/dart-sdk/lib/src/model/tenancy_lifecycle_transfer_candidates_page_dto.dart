//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tenancy_lifecycle_transfer_candidate_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_transfer_candidates_page_dto.g.dart';

/// TenancyLifecycleTransferCandidatesPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
/// * [pagination]
@BuiltValue()
abstract class TenancyLifecycleTransferCandidatesPageDto
    implements
        Built<TenancyLifecycleTransferCandidatesPageDto,
            TenancyLifecycleTransferCandidatesPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<TenancyLifecycleTransferCandidateDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  TenancyLifecycleTransferCandidatesPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  TenancyLifecycleTransferCandidatesPageDto._();

  factory TenancyLifecycleTransferCandidatesPageDto(
          [void updates(TenancyLifecycleTransferCandidatesPageDtoBuilder b)]) =
      _$TenancyLifecycleTransferCandidatesPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleTransferCandidatesPageDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleTransferCandidatesPageDto> get serializer =>
      _$TenancyLifecycleTransferCandidatesPageDtoSerializer();
}

class _$TenancyLifecycleTransferCandidatesPageDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleTransferCandidatesPageDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleTransferCandidatesPageDto,
    _$TenancyLifecycleTransferCandidatesPageDto
  ];

  @override
  final String wireName = r'TenancyLifecycleTransferCandidatesPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleTransferCandidatesPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(TenancyLifecycleTransferCandidateDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
          TenancyLifecycleTransferCandidatesPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleTransferCandidatesPageDto object, {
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
    required TenancyLifecycleTransferCandidatesPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(TenancyLifecycleTransferCandidateDto)]),
          ) as BuiltList<TenancyLifecycleTransferCandidateDto>;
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
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                TenancyLifecycleTransferCandidatesPageDtoPaginationEnum),
          ) as TenancyLifecycleTransferCandidatesPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TenancyLifecycleTransferCandidatesPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleTransferCandidatesPageDtoBuilder();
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

class TenancyLifecycleTransferCandidatesPageDtoPaginationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const TenancyLifecycleTransferCandidatesPageDtoPaginationEnum
      LIVE_KEYSET =
      _$tenancyLifecycleTransferCandidatesPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<TenancyLifecycleTransferCandidatesPageDtoPaginationEnum>
      get serializer =>
          _$tenancyLifecycleTransferCandidatesPageDtoPaginationEnumSerializer;

  const TenancyLifecycleTransferCandidatesPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<TenancyLifecycleTransferCandidatesPageDtoPaginationEnum>
      get values =>
          _$tenancyLifecycleTransferCandidatesPageDtoPaginationEnumValues;
  static TenancyLifecycleTransferCandidatesPageDtoPaginationEnum valueOf(
          String name) =>
      _$tenancyLifecycleTransferCandidatesPageDtoPaginationEnumValueOf(name);
}
