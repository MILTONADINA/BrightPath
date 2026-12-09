//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_incident_report_dto.g.dart';

/// PrivacyIncidentReportDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency)
/// * [summary] - Operator summary of the suspected incident. Opaque references only; never paste school content.
@BuiltValue()
abstract class PrivacyIncidentReportDto
    implements
        Built<PrivacyIncidentReportDto, PrivacyIncidentReportDtoBuilder> {
  /// Client intent id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Operator summary of the suspected incident. Opaque references only; never paste school content.
  @BuiltValueField(wireName: r'summary')
  String get summary;

  PrivacyIncidentReportDto._();

  factory PrivacyIncidentReportDto([
    void updates(PrivacyIncidentReportDtoBuilder b),
  ]) = _$PrivacyIncidentReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyIncidentReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyIncidentReportDto> get serializer =>
      _$PrivacyIncidentReportDtoSerializer();
}

class _$PrivacyIncidentReportDtoSerializer
    implements PrimitiveSerializer<PrivacyIncidentReportDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyIncidentReportDto,
    _$PrivacyIncidentReportDto,
  ];

  @override
  final String wireName = r'PrivacyIncidentReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyIncidentReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'summary';
    yield serializers.serialize(
      object.summary,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyIncidentReportDto object, {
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
    required PrivacyIncidentReportDtoBuilder result,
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
        case r'summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.summary = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyIncidentReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyIncidentReportDtoBuilder();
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
