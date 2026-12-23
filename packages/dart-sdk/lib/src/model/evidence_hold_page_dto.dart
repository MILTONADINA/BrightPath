//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/evidence_hold_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'evidence_hold_page_dto.g.dart';

/// EvidenceHoldPageDto
///
/// Properties:
/// * [nextCursor]
/// * [pagination]
/// * [items]
@BuiltValue()
abstract class EvidenceHoldPageDto
    implements Built<EvidenceHoldPageDto, EvidenceHoldPageDtoBuilder> {
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  EvidenceHoldPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<EvidenceHoldViewDto> get items;

  EvidenceHoldPageDto._();

  factory EvidenceHoldPageDto([void updates(EvidenceHoldPageDtoBuilder b)]) =
      _$EvidenceHoldPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EvidenceHoldPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EvidenceHoldPageDto> get serializer =>
      _$EvidenceHoldPageDtoSerializer();
}

class _$EvidenceHoldPageDtoSerializer
    implements PrimitiveSerializer<EvidenceHoldPageDto> {
  @override
  final Iterable<Type> types = const [
    EvidenceHoldPageDto,
    _$EvidenceHoldPageDto
  ];

  @override
  final String wireName = r'EvidenceHoldPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EvidenceHoldPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(EvidenceHoldPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(EvidenceHoldViewDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EvidenceHoldPageDto object, {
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
    required EvidenceHoldPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'nextCursor':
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
            specifiedType: const FullType(EvidenceHoldPageDtoPaginationEnum),
          ) as EvidenceHoldPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(EvidenceHoldViewDto)]),
          ) as BuiltList<EvidenceHoldViewDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EvidenceHoldPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EvidenceHoldPageDtoBuilder();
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

class EvidenceHoldPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EvidenceHoldPageDtoPaginationEnum LIVE_KEYSET =
      _$evidenceHoldPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<EvidenceHoldPageDtoPaginationEnum> get serializer =>
      _$evidenceHoldPageDtoPaginationEnumSerializer;

  const EvidenceHoldPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<EvidenceHoldPageDtoPaginationEnum> get values =>
      _$evidenceHoldPageDtoPaginationEnumValues;
  static EvidenceHoldPageDtoPaginationEnum valueOf(String name) =>
      _$evidenceHoldPageDtoPaginationEnumValueOf(name);
}
