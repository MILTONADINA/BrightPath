//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_award_label_dto.g.dart';

/// AlumniProfileConsentAwardLabelDto
///
/// Properties:
/// * [awardRef]
/// * [label] - Label from the academic authority
/// * [issuedPeriod]
@BuiltValue()
abstract class AlumniProfileConsentAwardLabelDto
    implements
        Built<
          AlumniProfileConsentAwardLabelDto,
          AlumniProfileConsentAwardLabelDtoBuilder
        > {
  @BuiltValueField(wireName: r'award_ref')
  String get awardRef;

  /// Label from the academic authority
  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'issued_period')
  String get issuedPeriod;

  AlumniProfileConsentAwardLabelDto._();

  factory AlumniProfileConsentAwardLabelDto([
    void updates(AlumniProfileConsentAwardLabelDtoBuilder b),
  ]) = _$AlumniProfileConsentAwardLabelDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentAwardLabelDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentAwardLabelDto> get serializer =>
      _$AlumniProfileConsentAwardLabelDtoSerializer();
}

class _$AlumniProfileConsentAwardLabelDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentAwardLabelDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentAwardLabelDto,
    _$AlumniProfileConsentAwardLabelDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentAwardLabelDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentAwardLabelDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentAwardLabelDto object, {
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
    required AlumniProfileConsentAwardLabelDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentAwardLabelDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentAwardLabelDtoBuilder();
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
