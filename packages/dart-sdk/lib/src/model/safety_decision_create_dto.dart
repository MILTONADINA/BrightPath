//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'safety_decision_create_dto.g.dart';

/// SafetyDecisionCreateDto
///
/// Properties:
/// * [id] - Client id; the intent_id
/// * [decision]
/// * [supersedesId] - Decision corrected
@BuiltValue()
abstract class SafetyDecisionCreateDto
    implements Built<SafetyDecisionCreateDto, SafetyDecisionCreateDtoBuilder> {
  /// Client id; the intent_id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'decision')
  SafetyDecisionCreateDtoDecisionEnum get decision;
  // enum decisionEnum {  site_safe,  not_safe,  };

  /// Decision corrected
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  SafetyDecisionCreateDto._();

  factory SafetyDecisionCreateDto(
          [void updates(SafetyDecisionCreateDtoBuilder b)]) =
      _$SafetyDecisionCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SafetyDecisionCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SafetyDecisionCreateDto> get serializer =>
      _$SafetyDecisionCreateDtoSerializer();
}

class _$SafetyDecisionCreateDtoSerializer
    implements PrimitiveSerializer<SafetyDecisionCreateDto> {
  @override
  final Iterable<Type> types = const [
    SafetyDecisionCreateDto,
    _$SafetyDecisionCreateDto
  ];

  @override
  final String wireName = r'SafetyDecisionCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SafetyDecisionCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(SafetyDecisionCreateDtoDecisionEnum),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SafetyDecisionCreateDto object, {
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
    required SafetyDecisionCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SafetyDecisionCreateDtoDecisionEnum),
          ) as SafetyDecisionCreateDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SafetyDecisionCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SafetyDecisionCreateDtoBuilder();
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

class SafetyDecisionCreateDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'site_safe')
  static const SafetyDecisionCreateDtoDecisionEnum siteSafe =
      _$safetyDecisionCreateDtoDecisionEnum_siteSafe;
  @BuiltValueEnumConst(wireName: r'not_safe')
  static const SafetyDecisionCreateDtoDecisionEnum notSafe =
      _$safetyDecisionCreateDtoDecisionEnum_notSafe;

  static Serializer<SafetyDecisionCreateDtoDecisionEnum> get serializer =>
      _$safetyDecisionCreateDtoDecisionEnumSerializer;

  const SafetyDecisionCreateDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<SafetyDecisionCreateDtoDecisionEnum> get values =>
      _$safetyDecisionCreateDtoDecisionEnumValues;
  static SafetyDecisionCreateDtoDecisionEnum valueOf(String name) =>
      _$safetyDecisionCreateDtoDecisionEnumValueOf(name);
}
