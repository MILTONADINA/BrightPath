//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'parent_grant_consent_dto.g.dart';

/// ParentGrantConsentDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [consentType] - Type of consent being granted
/// * [granted] - Whether consent is granted or revoked
@BuiltValue()
abstract class ParentGrantConsentDto
    implements Built<ParentGrantConsentDto, ParentGrantConsentDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Type of consent being granted
  @BuiltValueField(wireName: r'consentType')
  String get consentType;

  /// Whether consent is granted or revoked
  @BuiltValueField(wireName: r'granted')
  bool get granted;

  ParentGrantConsentDto._();

  factory ParentGrantConsentDto([
    void updates(ParentGrantConsentDtoBuilder b),
  ]) = _$ParentGrantConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParentGrantConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParentGrantConsentDto> get serializer =>
      _$ParentGrantConsentDtoSerializer();
}

class _$ParentGrantConsentDtoSerializer
    implements PrimitiveSerializer<ParentGrantConsentDto> {
  @override
  final Iterable<Type> types = const [
    ParentGrantConsentDto,
    _$ParentGrantConsentDto,
  ];

  @override
  final String wireName = r'ParentGrantConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParentGrantConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'consentType';
    yield serializers.serialize(
      object.consentType,
      specifiedType: const FullType(String),
    );
    yield r'granted';
    yield serializers.serialize(
      object.granted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParentGrantConsentDto object, {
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
    required ParentGrantConsentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'consentType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consentType = valueDes;
          break;
        case r'granted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.granted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParentGrantConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParentGrantConsentDtoBuilder();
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
