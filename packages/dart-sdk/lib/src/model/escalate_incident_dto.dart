//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'escalate_incident_dto.g.dart';

/// EscalateIncidentDto
///
/// Properties:
/// * [intentId] - Idempotency intent id
/// * [authorityClass] - Lower-case token
/// * [reason]
@BuiltValue()
abstract class EscalateIncidentDto
    implements Built<EscalateIncidentDto, EscalateIncidentDtoBuilder> {
  /// Idempotency intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Lower-case token
  @BuiltValueField(wireName: r'authority_class')
  String get authorityClass;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  EscalateIncidentDto._();

  factory EscalateIncidentDto([void updates(EscalateIncidentDtoBuilder b)]) =
      _$EscalateIncidentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EscalateIncidentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EscalateIncidentDto> get serializer =>
      _$EscalateIncidentDtoSerializer();
}

class _$EscalateIncidentDtoSerializer
    implements PrimitiveSerializer<EscalateIncidentDto> {
  @override
  final Iterable<Type> types = const [
    EscalateIncidentDto,
    _$EscalateIncidentDto,
  ];

  @override
  final String wireName = r'EscalateIncidentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EscalateIncidentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'authority_class';
    yield serializers.serialize(
      object.authorityClass,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EscalateIncidentDto object, {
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
    required EscalateIncidentDtoBuilder result,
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
        case r'authority_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityClass = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EscalateIncidentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EscalateIncidentDtoBuilder();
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
