//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_plan_item_dto.g.dart';

/// LmsPlanItemDto
///
/// Properties:
/// * [kind]
/// * [contributionId]
@BuiltValue()
abstract class LmsPlanItemDto
    implements Built<LmsPlanItemDto, LmsPlanItemDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  LmsPlanItemDtoKindEnum get kind;
  // enum kindEnum {  contribution,  safeguarding_evidence,  };

  @BuiltValueField(wireName: r'contributionId')
  String get contributionId;

  LmsPlanItemDto._();

  factory LmsPlanItemDto([void updates(LmsPlanItemDtoBuilder b)]) =
      _$LmsPlanItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsPlanItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsPlanItemDto> get serializer =>
      _$LmsPlanItemDtoSerializer();
}

class _$LmsPlanItemDtoSerializer
    implements PrimitiveSerializer<LmsPlanItemDto> {
  @override
  final Iterable<Type> types = const [LmsPlanItemDto, _$LmsPlanItemDto];

  @override
  final String wireName = r'LmsPlanItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsPlanItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(LmsPlanItemDtoKindEnum),
    );
    yield r'contributionId';
    yield serializers.serialize(
      object.contributionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsPlanItemDto object, {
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
    required LmsPlanItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsPlanItemDtoKindEnum),
          ) as LmsPlanItemDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'contributionId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.contributionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsPlanItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsPlanItemDtoBuilder();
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

class LmsPlanItemDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'contribution')
  static const LmsPlanItemDtoKindEnum contribution =
      _$lmsPlanItemDtoKindEnum_contribution;
  @BuiltValueEnumConst(wireName: r'safeguarding_evidence')
  static const LmsPlanItemDtoKindEnum safeguardingEvidence =
      _$lmsPlanItemDtoKindEnum_safeguardingEvidence;

  static Serializer<LmsPlanItemDtoKindEnum> get serializer =>
      _$lmsPlanItemDtoKindEnumSerializer;

  const LmsPlanItemDtoKindEnum._(String name) : super(name);

  static BuiltSet<LmsPlanItemDtoKindEnum> get values =>
      _$lmsPlanItemDtoKindEnumValues;
  static LmsPlanItemDtoKindEnum valueOf(String name) =>
      _$lmsPlanItemDtoKindEnumValueOf(name);
}
