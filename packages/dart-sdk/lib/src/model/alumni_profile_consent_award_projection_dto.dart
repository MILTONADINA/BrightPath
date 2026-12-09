//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_profile_consent_award_label_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_award_projection_dto.g.dart';

/// AlumniProfileConsentAwardProjectionDto
///
/// Properties:
/// * [id]
/// * [awardRef]
/// * [awardVersion]
/// * [projection] - Null when the academic authority gives no answer
@BuiltValue()
abstract class AlumniProfileConsentAwardProjectionDto
    implements
        Built<
          AlumniProfileConsentAwardProjectionDto,
          AlumniProfileConsentAwardProjectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'award_ref')
  String get awardRef;

  @BuiltValueField(wireName: r'award_version')
  num get awardVersion;

  /// Null when the academic authority gives no answer
  @BuiltValueField(wireName: r'projection')
  AlumniProfileConsentAwardLabelDto? get projection;

  AlumniProfileConsentAwardProjectionDto._();

  factory AlumniProfileConsentAwardProjectionDto([
    void updates(AlumniProfileConsentAwardProjectionDtoBuilder b),
  ]) = _$AlumniProfileConsentAwardProjectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentAwardProjectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentAwardProjectionDto> get serializer =>
      _$AlumniProfileConsentAwardProjectionDtoSerializer();
}

class _$AlumniProfileConsentAwardProjectionDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentAwardProjectionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentAwardProjectionDto,
    _$AlumniProfileConsentAwardProjectionDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentAwardProjectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentAwardProjectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'award_ref';
    yield serializers.serialize(
      object.awardRef,
      specifiedType: const FullType(String),
    );
    yield r'award_version';
    yield serializers.serialize(
      object.awardVersion,
      specifiedType: const FullType(num),
    );
    yield r'projection';
    yield object.projection == null
        ? null
        : serializers.serialize(
            object.projection,
            specifiedType: const FullType.nullable(
              AlumniProfileConsentAwardLabelDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentAwardProjectionDto object, {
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
    required AlumniProfileConsentAwardProjectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'award_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardRef = valueDes;
          break;
        case r'award_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.awardVersion = valueDes;
          break;
        case r'projection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniProfileConsentAwardLabelDto,
                    ),
                  )
                  as AlumniProfileConsentAwardLabelDto?;
          if (valueDes == null) continue;
          result.projection.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentAwardProjectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentAwardProjectionDtoBuilder();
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
