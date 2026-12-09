//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_profile_consent_directory_status_dto.g.dart';

/// AlumniProfileConsentDirectoryStatusDto
///
/// Properties:
/// * [state]
/// * [version]
/// * [discoverable] - Published under a still-effective grant
@BuiltValue()
abstract class AlumniProfileConsentDirectoryStatusDto
    implements
        Built<
          AlumniProfileConsentDirectoryStatusDto,
          AlumniProfileConsentDirectoryStatusDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  AlumniProfileConsentDirectoryStatusDtoStateEnum get state;
  // enum stateEnum {  PRIVATE,  ELIGIBLE,  PUBLISHED,  SUSPENDED,  WITHDRAWN,  CORRECTED,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  /// Published under a still-effective grant
  @BuiltValueField(wireName: r'discoverable')
  bool get discoverable;

  AlumniProfileConsentDirectoryStatusDto._();

  factory AlumniProfileConsentDirectoryStatusDto([
    void updates(AlumniProfileConsentDirectoryStatusDtoBuilder b),
  ]) = _$AlumniProfileConsentDirectoryStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniProfileConsentDirectoryStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniProfileConsentDirectoryStatusDto> get serializer =>
      _$AlumniProfileConsentDirectoryStatusDtoSerializer();
}

class _$AlumniProfileConsentDirectoryStatusDtoSerializer
    implements PrimitiveSerializer<AlumniProfileConsentDirectoryStatusDto> {
  @override
  final Iterable<Type> types = const [
    AlumniProfileConsentDirectoryStatusDto,
    _$AlumniProfileConsentDirectoryStatusDto,
  ];

  @override
  final String wireName = r'AlumniProfileConsentDirectoryStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniProfileConsentDirectoryStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniProfileConsentDirectoryStatusDtoStateEnum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'discoverable';
    yield serializers.serialize(
      object.discoverable,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniProfileConsentDirectoryStatusDto object, {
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
    required AlumniProfileConsentDirectoryStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniProfileConsentDirectoryStatusDtoStateEnum,
                    ),
                  )
                  as AlumniProfileConsentDirectoryStatusDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'discoverable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.discoverable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniProfileConsentDirectoryStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniProfileConsentDirectoryStatusDtoBuilder();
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

class AlumniProfileConsentDirectoryStatusDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRIVATE')
  static const AlumniProfileConsentDirectoryStatusDtoStateEnum PRIVATE =
      _$alumniProfileConsentDirectoryStatusDtoStateEnum_PRIVATE;
  @BuiltValueEnumConst(wireName: r'ELIGIBLE')
  static const AlumniProfileConsentDirectoryStatusDtoStateEnum ELIGIBLE =
      _$alumniProfileConsentDirectoryStatusDtoStateEnum_ELIGIBLE;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const AlumniProfileConsentDirectoryStatusDtoStateEnum PUBLISHED =
      _$alumniProfileConsentDirectoryStatusDtoStateEnum_PUBLISHED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const AlumniProfileConsentDirectoryStatusDtoStateEnum SUSPENDED =
      _$alumniProfileConsentDirectoryStatusDtoStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AlumniProfileConsentDirectoryStatusDtoStateEnum WITHDRAWN =
      _$alumniProfileConsentDirectoryStatusDtoStateEnum_WITHDRAWN;
  @BuiltValueEnumConst(wireName: r'CORRECTED')
  static const AlumniProfileConsentDirectoryStatusDtoStateEnum CORRECTED =
      _$alumniProfileConsentDirectoryStatusDtoStateEnum_CORRECTED;

  static Serializer<AlumniProfileConsentDirectoryStatusDtoStateEnum>
  get serializer => _$alumniProfileConsentDirectoryStatusDtoStateEnumSerializer;

  const AlumniProfileConsentDirectoryStatusDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniProfileConsentDirectoryStatusDtoStateEnum> get values =>
      _$alumniProfileConsentDirectoryStatusDtoStateEnumValues;
  static AlumniProfileConsentDirectoryStatusDtoStateEnum valueOf(String name) =>
      _$alumniProfileConsentDirectoryStatusDtoStateEnumValueOf(name);
}
