//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_onboarding_state_dto.g.dart';

/// UpdateOnboardingStateDto
///
/// Properties:
/// * [persona] - User persona (e.g. admin, teacher)
/// * [currentStep] - Current onboarding step number
/// * [completedSteps] - List of completed step identifiers
/// * [skippedSteps] - List of skipped step identifiers
/// * [metadata] - Arbitrary metadata for the onboarding state
@BuiltValue()
abstract class UpdateOnboardingStateDto
    implements
        Built<UpdateOnboardingStateDto, UpdateOnboardingStateDtoBuilder> {
  /// User persona (e.g. admin, teacher)
  @BuiltValueField(wireName: r'persona')
  String? get persona;

  /// Current onboarding step number
  @BuiltValueField(wireName: r'current_step')
  num? get currentStep;

  /// List of completed step identifiers
  @BuiltValueField(wireName: r'completed_steps')
  BuiltList<String>? get completedSteps;

  /// List of skipped step identifiers
  @BuiltValueField(wireName: r'skipped_steps')
  BuiltList<String>? get skippedSteps;

  /// Arbitrary metadata for the onboarding state
  @BuiltValueField(wireName: r'metadata')
  JsonObject? get metadata;

  UpdateOnboardingStateDto._();

  factory UpdateOnboardingStateDto([
    void updates(UpdateOnboardingStateDtoBuilder b),
  ]) = _$UpdateOnboardingStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateOnboardingStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateOnboardingStateDto> get serializer =>
      _$UpdateOnboardingStateDtoSerializer();
}

class _$UpdateOnboardingStateDtoSerializer
    implements PrimitiveSerializer<UpdateOnboardingStateDto> {
  @override
  final Iterable<Type> types = const [
    UpdateOnboardingStateDto,
    _$UpdateOnboardingStateDto,
  ];

  @override
  final String wireName = r'UpdateOnboardingStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateOnboardingStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.persona != null) {
      yield r'persona';
      yield serializers.serialize(
        object.persona,
        specifiedType: const FullType(String),
      );
    }
    if (object.currentStep != null) {
      yield r'current_step';
      yield serializers.serialize(
        object.currentStep,
        specifiedType: const FullType(num),
      );
    }
    if (object.completedSteps != null) {
      yield r'completed_steps';
      yield serializers.serialize(
        object.completedSteps,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.skippedSteps != null) {
      yield r'skipped_steps';
      yield serializers.serialize(
        object.skippedSteps,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateOnboardingStateDto object, {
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
    required UpdateOnboardingStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'persona':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.persona = valueDes;
          break;
        case r'current_step':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.currentStep = valueDes;
          break;
        case r'completed_steps':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.completedSteps.replace(valueDes);
          break;
        case r'skipped_steps':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.skippedSteps.replace(valueDes);
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.metadata = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateOnboardingStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateOnboardingStateDtoBuilder();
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
