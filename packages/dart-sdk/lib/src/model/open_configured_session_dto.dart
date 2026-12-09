//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'open_configured_session_dto.g.dart';

/// OpenConfiguredSessionDto
///
/// Properties:
/// * [intentId] - Client intent; replays return the same aggregate
/// * [cohortId] - classes.id of the cohort
/// * [sessionDate]
/// * [configuredSessionId] - Must be a configured_session_id of the published policy
@BuiltValue()
abstract class OpenConfiguredSessionDto
    implements
        Built<OpenConfiguredSessionDto, OpenConfiguredSessionDtoBuilder> {
  /// Client intent; replays return the same aggregate
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// classes.id of the cohort
  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'session_date')
  String get sessionDate;

  /// Must be a configured_session_id of the published policy
  @BuiltValueField(wireName: r'configured_session_id')
  String get configuredSessionId;

  OpenConfiguredSessionDto._();

  factory OpenConfiguredSessionDto([
    void updates(OpenConfiguredSessionDtoBuilder b),
  ]) = _$OpenConfiguredSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OpenConfiguredSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OpenConfiguredSessionDto> get serializer =>
      _$OpenConfiguredSessionDtoSerializer();
}

class _$OpenConfiguredSessionDtoSerializer
    implements PrimitiveSerializer<OpenConfiguredSessionDto> {
  @override
  final Iterable<Type> types = const [
    OpenConfiguredSessionDto,
    _$OpenConfiguredSessionDto,
  ];

  @override
  final String wireName = r'OpenConfiguredSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OpenConfiguredSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'session_date';
    yield serializers.serialize(
      object.sessionDate,
      specifiedType: const FullType(String),
    );
    yield r'configured_session_id';
    yield serializers.serialize(
      object.configuredSessionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OpenConfiguredSessionDto object, {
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
    required OpenConfiguredSessionDtoBuilder result,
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
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'session_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionDate = valueDes;
          break;
        case r'configured_session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.configuredSessionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OpenConfiguredSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OpenConfiguredSessionDtoBuilder();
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
