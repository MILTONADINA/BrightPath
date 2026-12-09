//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_employment_appeal_dto.g.dart';

/// CreateEmploymentAppealDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same appeal
/// * [appealedTransitionId] - Employment transition being appealed (must belong to this staff member)
@BuiltValue()
abstract class CreateEmploymentAppealDto
    implements
        Built<CreateEmploymentAppealDto, CreateEmploymentAppealDtoBuilder> {
  /// Client-generated intent id; a replay returns the same appeal
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Employment transition being appealed (must belong to this staff member)
  @BuiltValueField(wireName: r'appealed_transition_id')
  String get appealedTransitionId;

  CreateEmploymentAppealDto._();

  factory CreateEmploymentAppealDto([
    void updates(CreateEmploymentAppealDtoBuilder b),
  ]) = _$CreateEmploymentAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEmploymentAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEmploymentAppealDto> get serializer =>
      _$CreateEmploymentAppealDtoSerializer();
}

class _$CreateEmploymentAppealDtoSerializer
    implements PrimitiveSerializer<CreateEmploymentAppealDto> {
  @override
  final Iterable<Type> types = const [
    CreateEmploymentAppealDto,
    _$CreateEmploymentAppealDto,
  ];

  @override
  final String wireName = r'CreateEmploymentAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEmploymentAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'appealed_transition_id';
    yield serializers.serialize(
      object.appealedTransitionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEmploymentAppealDto object, {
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
    required CreateEmploymentAppealDtoBuilder result,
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
        case r'appealed_transition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealedTransitionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEmploymentAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEmploymentAppealDtoBuilder();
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
