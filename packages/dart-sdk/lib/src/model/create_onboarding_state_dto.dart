//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_onboarding_state_dto.g.dart';

/// CreateOnboardingStateDto
///
/// Properties:
/// * [persona] - User persona
/// * [currentStep] - Current step index
/// * [totalSteps] - Total number of steps
/// * [completedSteps] - Distinct indices of completed steps, each below total_steps
/// * [skippedSteps] - Distinct indices of skipped steps, each below total_steps
/// * [correlationId] - Client correlation ID; a repeat of the stored value is an idempotent replay
/// * [metadata] - Additional metadata (at most 8192 bytes as JSON)
@BuiltValue()
abstract class CreateOnboardingStateDto
    implements
        Built<CreateOnboardingStateDto, CreateOnboardingStateDtoBuilder> {
  /// User persona
  @BuiltValueField(wireName: r'persona')
  CreateOnboardingStateDtoPersonaEnum get persona;
  // enum personaEnum {  school_admin,  end_user,  };

  /// Current step index
  @BuiltValueField(wireName: r'current_step')
  int get currentStep;

  /// Total number of steps
  @BuiltValueField(wireName: r'total_steps')
  int get totalSteps;

  /// Distinct indices of completed steps, each below total_steps
  @BuiltValueField(wireName: r'completed_steps')
  BuiltSet<int> get completedSteps;

  /// Distinct indices of skipped steps, each below total_steps
  @BuiltValueField(wireName: r'skipped_steps')
  BuiltSet<int> get skippedSteps;

  /// Client correlation ID; a repeat of the stored value is an idempotent replay
  @BuiltValueField(wireName: r'correlation_id')
  String get correlationId;

  /// Additional metadata (at most 8192 bytes as JSON)
  @BuiltValueField(wireName: r'metadata')
  BuiltMap<String, JsonObject?> get metadata;

  CreateOnboardingStateDto._();

  factory CreateOnboardingStateDto([
    void updates(CreateOnboardingStateDtoBuilder b),
  ]) = _$CreateOnboardingStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateOnboardingStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateOnboardingStateDto> get serializer =>
      _$CreateOnboardingStateDtoSerializer();
}

class _$CreateOnboardingStateDtoSerializer
    implements PrimitiveSerializer<CreateOnboardingStateDto> {
  @override
  final Iterable<Type> types = const [
    CreateOnboardingStateDto,
    _$CreateOnboardingStateDto,
  ];

  @override
  final String wireName = r'CreateOnboardingStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateOnboardingStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'persona';
    yield serializers.serialize(
      object.persona,
      specifiedType: const FullType(CreateOnboardingStateDtoPersonaEnum),
    );
    yield r'current_step';
    yield serializers.serialize(
      object.currentStep,
      specifiedType: const FullType(int),
    );
    yield r'total_steps';
    yield serializers.serialize(
      object.totalSteps,
      specifiedType: const FullType(int),
    );
    yield r'completed_steps';
    yield serializers.serialize(
      object.completedSteps,
      specifiedType: const FullType(BuiltSet, [FullType(int)]),
    );
    yield r'skipped_steps';
    yield serializers.serialize(
      object.skippedSteps,
      specifiedType: const FullType(BuiltSet, [FullType(int)]),
    );
    yield r'correlation_id';
    yield serializers.serialize(
      object.correlationId,
      specifiedType: const FullType(String),
    );
    yield r'metadata';
    yield serializers.serialize(
      object.metadata,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateOnboardingStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateOnboardingStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'persona':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CreateOnboardingStateDtoPersonaEnum),
          ) as CreateOnboardingStateDtoPersonaEnum;
          result.persona = valueDes;
          break;
        case r'current_step':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.currentStep = valueDes;
          break;
        case r'total_steps':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.totalSteps = valueDes;
          break;
        case r'completed_steps':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltSet, [FullType(int)]),
          ) as BuiltSet<int>;
          result.completedSteps.replace(valueDes);
          break;
        case r'skipped_steps':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltSet, [FullType(int)]),
          ) as BuiltSet<int>;
          result.skippedSteps.replace(valueDes);
          break;
        case r'correlation_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.correlationId = valueDes;
          break;
        case r'metadata':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          ) as BuiltMap<String, JsonObject?>;
          result.metadata.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateOnboardingStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateOnboardingStateDtoBuilder();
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

class CreateOnboardingStateDtoPersonaEnum extends EnumClass {
  /// User persona
  @BuiltValueEnumConst(wireName: r'school_admin')
  static const CreateOnboardingStateDtoPersonaEnum schoolAdmin =
      _$createOnboardingStateDtoPersonaEnum_schoolAdmin;

  /// User persona
  @BuiltValueEnumConst(wireName: r'end_user')
  static const CreateOnboardingStateDtoPersonaEnum endUser =
      _$createOnboardingStateDtoPersonaEnum_endUser;

  static Serializer<CreateOnboardingStateDtoPersonaEnum> get serializer =>
      _$createOnboardingStateDtoPersonaEnumSerializer;

  const CreateOnboardingStateDtoPersonaEnum._(String name) : super(name);

  static BuiltSet<CreateOnboardingStateDtoPersonaEnum> get values =>
      _$createOnboardingStateDtoPersonaEnumValues;
  static CreateOnboardingStateDtoPersonaEnum valueOf(String name) =>
      _$createOnboardingStateDtoPersonaEnumValueOf(name);
}
