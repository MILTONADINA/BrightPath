//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/attendance_policy_configuration_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_policy_draft_dto.g.dart';

/// CreatePolicyDraftDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same draft
/// * [configuration]
@BuiltValue()
abstract class CreatePolicyDraftDto
    implements Built<CreatePolicyDraftDto, CreatePolicyDraftDtoBuilder> {
  /// Client intent; a replay returns the same draft
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'configuration')
  AttendancePolicyConfigurationDto? get configuration;

  CreatePolicyDraftDto._();

  factory CreatePolicyDraftDto([void updates(CreatePolicyDraftDtoBuilder b)]) =
      _$CreatePolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePolicyDraftDto> get serializer =>
      _$CreatePolicyDraftDtoSerializer();
}

class _$CreatePolicyDraftDtoSerializer
    implements PrimitiveSerializer<CreatePolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    CreatePolicyDraftDto,
    _$CreatePolicyDraftDto,
  ];

  @override
  final String wireName = r'CreatePolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.configuration != null) {
      yield r'configuration';
      yield serializers.serialize(
        object.configuration,
        specifiedType: const FullType(AttendancePolicyConfigurationDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePolicyDraftDto object, {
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
    required CreatePolicyDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'configuration':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AttendancePolicyConfigurationDto,
                    ),
                  )
                  as AttendancePolicyConfigurationDto;
          result.configuration.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePolicyDraftDtoBuilder();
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
