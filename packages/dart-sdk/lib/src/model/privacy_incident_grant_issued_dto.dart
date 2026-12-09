//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_incident_grant_issued_dto.g.dart';

/// PrivacyIncidentGrantIssuedDto
///
/// Properties:
/// * [grantId]
/// * [expiresAt]
@BuiltValue()
abstract class PrivacyIncidentGrantIssuedDto
    implements
        Built<
          PrivacyIncidentGrantIssuedDto,
          PrivacyIncidentGrantIssuedDtoBuilder
        > {
  @BuiltValueField(wireName: r'grantId')
  String get grantId;

  @BuiltValueField(wireName: r'expiresAt')
  DateTime get expiresAt;

  PrivacyIncidentGrantIssuedDto._();

  factory PrivacyIncidentGrantIssuedDto([
    void updates(PrivacyIncidentGrantIssuedDtoBuilder b),
  ]) = _$PrivacyIncidentGrantIssuedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyIncidentGrantIssuedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyIncidentGrantIssuedDto> get serializer =>
      _$PrivacyIncidentGrantIssuedDtoSerializer();
}

class _$PrivacyIncidentGrantIssuedDtoSerializer
    implements PrimitiveSerializer<PrivacyIncidentGrantIssuedDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyIncidentGrantIssuedDto,
    _$PrivacyIncidentGrantIssuedDto,
  ];

  @override
  final String wireName = r'PrivacyIncidentGrantIssuedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyIncidentGrantIssuedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'grantId';
    yield serializers.serialize(
      object.grantId,
      specifiedType: const FullType(String),
    );
    yield r'expiresAt';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyIncidentGrantIssuedDto object, {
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
    required PrivacyIncidentGrantIssuedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantId = valueDes;
          break;
        case r'expiresAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyIncidentGrantIssuedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyIncidentGrantIssuedDtoBuilder();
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
