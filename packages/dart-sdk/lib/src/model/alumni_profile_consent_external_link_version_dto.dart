//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_external_link_version_dto.g.dart';

/// AlumniProfileConsentExternalLinkVersionDto
///
/// Properties:
/// * [destinationClass]
/// * [version]
@BuiltValue()
abstract class AlumniProfileConsentExternalLinkVersionDto
    implements
        Built<
          AlumniProfileConsentExternalLinkVersionDto,
          AlumniProfileConsentExternalLinkVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'destination_class')
  AlumniProfileConsentExternalLinkVersionDtoDestinationClassEnum
  get destinationClass;
  // enum destinationClassEnum {  LINKEDIN,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  AlumniProfileConsentExternalLinkVersionDto._();

  factory AlumniProfileConsentExternalLinkVersionDto([
    void updates(AlumniProfileConsentExternalLinkVersionDtoBuilder b),
  ]) = _$AlumniProfileConsentExternalLinkVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentExternalLinkVersionDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentExternalLinkVersionDto>
  get serializer => _$AlumniProfileConsentExternalLinkVersionDtoSerializer();
}

class _$AlumniProfileConsentExternalLinkVersionDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentExternalLinkVersionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentExternalLinkVersionDto,
    _$AlumniProfileConsentExternalLinkVersionDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentExternalLinkVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentExternalLinkVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'destination_class';
    yield serializers.serialize(
      object.destinationClass,
      specifiedType: const FullType(
        AlumniProfileConsentExternalLinkVersionDtoDestinationClassEnum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentExternalLinkVersionDto object, {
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
    required AlumniProfileConsentExternalLinkVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'destination_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentExternalLinkVersionDtoDestinationClassEnum,
                    ),
                  )
                  as AlumniProfileConsentExternalLinkVersionDtoDestinationClassEnum;
          result.destinationClass = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentExternalLinkVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentExternalLinkVersionDtoBuilder();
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

class AlumniProfileConsentExternalLinkVersionDtoDestinationClassEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LINKEDIN')
  static const AlumniProfileConsentExternalLinkVersionDtoDestinationClassEnum
  LINKEDIN =
      _$alumniProfileConsentExternalLinkVersionDtoDestinationClassEnum_LINKEDIN;

  static Serializer<
    AlumniProfileConsentExternalLinkVersionDtoDestinationClassEnum
  >
  get serializer =>
      _$alumniProfileConsentExternalLinkVersionDtoDestinationClassEnumSerializer;

  const AlumniProfileConsentExternalLinkVersionDtoDestinationClassEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    AlumniProfileConsentExternalLinkVersionDtoDestinationClassEnum
  >
  get values =>
      _$alumniProfileConsentExternalLinkVersionDtoDestinationClassEnumValues;
  static AlumniProfileConsentExternalLinkVersionDtoDestinationClassEnum valueOf(
    String name,
  ) => _$alumniProfileConsentExternalLinkVersionDtoDestinationClassEnumValueOf(
    name,
  );
}
