//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_guardian_decision_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_guardian_decision_page_dto.g.dart';

/// LmsGuardianDecisionPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class LmsGuardianDecisionPageDto
    implements
        Built<LmsGuardianDecisionPageDto, LmsGuardianDecisionPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LmsGuardianDecisionPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<LmsGuardianDecisionViewDto> get items;

  @BuiltValueField(wireName: r'nextAfter')
  num? get nextAfter;

  LmsGuardianDecisionPageDto._();

  factory LmsGuardianDecisionPageDto(
          [void updates(LmsGuardianDecisionPageDtoBuilder b)]) =
      _$LmsGuardianDecisionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGuardianDecisionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGuardianDecisionPageDto> get serializer =>
      _$LmsGuardianDecisionPageDtoSerializer();
}

class _$LmsGuardianDecisionPageDtoSerializer
    implements PrimitiveSerializer<LmsGuardianDecisionPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsGuardianDecisionPageDto,
    _$LmsGuardianDecisionPageDto
  ];

  @override
  final String wireName = r'LmsGuardianDecisionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGuardianDecisionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LmsGuardianDecisionPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(LmsGuardianDecisionViewDto)]),
    );
    yield r'nextAfter';
    yield object.nextAfter == null
        ? null
        : serializers.serialize(
            object.nextAfter,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGuardianDecisionPageDto object, {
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
    required LmsGuardianDecisionPageDtoBuilder result,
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
                const FullType(LmsGuardianDecisionPageDtoPaginationEnum),
          ) as LmsGuardianDecisionPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(LmsGuardianDecisionViewDto)]),
          ) as BuiltList<LmsGuardianDecisionViewDto>;
          result.items.replace(valueDes);
          break;
        case r'nextAfter':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.nextAfter = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsGuardianDecisionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGuardianDecisionPageDtoBuilder();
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

class LmsGuardianDecisionPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LmsGuardianDecisionPageDtoPaginationEnum LIVE_KEYSET =
      _$lmsGuardianDecisionPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LmsGuardianDecisionPageDtoPaginationEnum> get serializer =>
      _$lmsGuardianDecisionPageDtoPaginationEnumSerializer;

  const LmsGuardianDecisionPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LmsGuardianDecisionPageDtoPaginationEnum> get values =>
      _$lmsGuardianDecisionPageDtoPaginationEnumValues;
  static LmsGuardianDecisionPageDtoPaginationEnum valueOf(String name) =>
      _$lmsGuardianDecisionPageDtoPaginationEnumValueOf(name);
}
