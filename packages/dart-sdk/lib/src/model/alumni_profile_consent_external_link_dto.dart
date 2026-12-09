//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_external_link_dto.g.dart';

/// AlumniProfileConsentExternalLinkDto
///
/// Properties:
/// * [intentId] - Client intent identifier for replay
/// * [expectedVersion] - Version the client last read (0 when none exists)
/// * [destinationClass]
/// * [url] - https URL on an approved host
@BuiltValue()
abstract class AlumniProfileConsentExternalLinkDto
    implements
        Built<
          AlumniProfileConsentExternalLinkDto,
          AlumniProfileConsentExternalLinkDtoBuilder
        > {
  /// Client intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the client last read (0 when none exists)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'destination_class')
  AlumniProfileConsentExternalLinkDtoDestinationClassEnum get destinationClass;
  // enum destinationClassEnum {  LINKEDIN,  };

  /// https URL on an approved host
  @BuiltValueField(wireName: r'url')
  String get url;

  AlumniProfileConsentExternalLinkDto._();

  factory AlumniProfileConsentExternalLinkDto([
    void updates(AlumniProfileConsentExternalLinkDtoBuilder b),
  ]) = _$AlumniProfileConsentExternalLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentExternalLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentExternalLinkDto> get serializer =>
      _$AlumniProfileConsentExternalLinkDtoSerializer();
}

class _$AlumniProfileConsentExternalLinkDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentExternalLinkDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentExternalLinkDto,
    _$AlumniProfileConsentExternalLinkDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentExternalLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentExternalLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'destination_class';
    yield serializers.serialize(
      object.destinationClass,
      specifiedType: const FullType(
        AlumniProfileConsentExternalLinkDtoDestinationClassEnum,
      ),
    );
    yield r'url';
    yield serializers.serialize(
      object.url,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentExternalLinkDto object, {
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
    required AlumniProfileConsentExternalLinkDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'destination_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentExternalLinkDtoDestinationClassEnum,
                    ),
                  )
                  as AlumniProfileConsentExternalLinkDtoDestinationClassEnum;
          result.destinationClass = valueDes;
          break;
        case r'url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.url = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentExternalLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentExternalLinkDtoBuilder();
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

class AlumniProfileConsentExternalLinkDtoDestinationClassEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LINKEDIN')
  static const AlumniProfileConsentExternalLinkDtoDestinationClassEnum
  LINKEDIN = _$alumniProfileConsentExternalLinkDtoDestinationClassEnum_LINKEDIN;

  static Serializer<AlumniProfileConsentExternalLinkDtoDestinationClassEnum>
  get serializer =>
      _$alumniProfileConsentExternalLinkDtoDestinationClassEnumSerializer;

  const AlumniProfileConsentExternalLinkDtoDestinationClassEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentExternalLinkDtoDestinationClassEnum>
  get values => _$alumniProfileConsentExternalLinkDtoDestinationClassEnumValues;
  static AlumniProfileConsentExternalLinkDtoDestinationClassEnum valueOf(
    String name,
  ) => _$alumniProfileConsentExternalLinkDtoDestinationClassEnumValueOf(name);
}
