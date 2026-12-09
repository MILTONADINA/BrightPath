//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_jc_purpose_consent_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_consent_change_dto.g.dart';

/// AlumniJcConsentChangeDto
///
/// Properties:
/// * [consent]
/// * [queuedAffected] - Queued dispatches the send-time re-check will drop
/// * [replayed]
@BuiltValue()
abstract class AlumniJcConsentChangeDto
    implements
        Built<AlumniJcConsentChangeDto, AlumniJcConsentChangeDtoBuilder> {
  @BuiltValueField(wireName: r'consent')
  AlumniJcPurposeConsentDto get consent;

  /// Queued dispatches the send-time re-check will drop
  @BuiltValueField(wireName: r'queued_affected')
  num get queuedAffected;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AlumniJcConsentChangeDto._();

  factory AlumniJcConsentChangeDto([
    void updates(AlumniJcConsentChangeDtoBuilder b),
  ]) = _$AlumniJcConsentChangeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcConsentChangeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcConsentChangeDto> get serializer =>
      _$AlumniJcConsentChangeDtoSerializer();
}

class _$AlumniJcConsentChangeDtoSerializer
    implements PrimitiveSerializer<AlumniJcConsentChangeDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcConsentChangeDto,
    _$AlumniJcConsentChangeDto,
  ];

  @override
  final String wireName = r'AlumniJcConsentChangeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcConsentChangeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'consent';
    yield serializers.serialize(
      object.consent,
      specifiedType: const FullType(AlumniJcPurposeConsentDto),
    );
    yield r'queued_affected';
    yield serializers.serialize(
      object.queuedAffected,
      specifiedType: const FullType(num),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcConsentChangeDto object, {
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
    required AlumniJcConsentChangeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'consent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AlumniJcPurposeConsentDto),
                  )
                  as AlumniJcPurposeConsentDto;
          result.consent.replace(valueDes);
          break;
        case r'queued_affected':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.queuedAffected = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcConsentChangeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcConsentChangeDtoBuilder();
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
