//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_award_link_response_dto.g.dart';

/// AlumniProfileConsentAwardLinkResponseDto
///
/// Properties:
/// * [awardRef]
/// * [label] - Label from the academic authority
/// * [issuedPeriod]
/// * [id]
/// * [awardVersion]
@BuiltValue()
abstract class AlumniProfileConsentAwardLinkResponseDto
    implements
        Built<
          AlumniProfileConsentAwardLinkResponseDto,
          AlumniProfileConsentAwardLinkResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'award_ref')
  String get awardRef;

  /// Label from the academic authority
  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'issued_period')
  String get issuedPeriod;

  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'award_version')
  num get awardVersion;

  AlumniProfileConsentAwardLinkResponseDto._();

  factory AlumniProfileConsentAwardLinkResponseDto([
    void updates(AlumniProfileConsentAwardLinkResponseDtoBuilder b),
  ]) = _$AlumniProfileConsentAwardLinkResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentAwardLinkResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentAwardLinkResponseDto> get serializer =>
      _$AlumniProfileConsentAwardLinkResponseDtoSerializer();
}

class _$AlumniProfileConsentAwardLinkResponseDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentAwardLinkResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentAwardLinkResponseDto,
    _$AlumniProfileConsentAwardLinkResponseDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentAwardLinkResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentAwardLinkResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'award_ref';
    yield serializers.serialize(
      object.awardRef,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'issued_period';
    yield serializers.serialize(
      object.issuedPeriod,
      specifiedType: const FullType(String),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'award_version';
    yield serializers.serialize(
      object.awardVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentAwardLinkResponseDto object, {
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
    required AlumniProfileConsentAwardLinkResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'award_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardRef = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'issued_period':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuedPeriod = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'award_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.awardVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentAwardLinkResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentAwardLinkResponseDtoBuilder();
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
