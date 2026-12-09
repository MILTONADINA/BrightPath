//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_directory_entry_dto.g.dart';

/// AlumniDirectoryEntryDto
///
/// Properties:
/// * [profileId]
/// * [fields] - Only fields published to the caller audience and purpose
@BuiltValue()
abstract class AlumniDirectoryEntryDto
    implements Built<AlumniDirectoryEntryDto, AlumniDirectoryEntryDtoBuilder> {
  @BuiltValueField(wireName: r'profileId')
  String get profileId;

  /// Only fields published to the caller audience and purpose
  @BuiltValueField(wireName: r'fields')
  BuiltMap<String, String?> get fields;

  AlumniDirectoryEntryDto._();

  factory AlumniDirectoryEntryDto([
    void updates(AlumniDirectoryEntryDtoBuilder b),
  ]) = _$AlumniDirectoryEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniDirectoryEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniDirectoryEntryDto> get serializer =>
      _$AlumniDirectoryEntryDtoSerializer();
}

class _$AlumniDirectoryEntryDtoSerializer
    implements PrimitiveSerializer<AlumniDirectoryEntryDto> {
  @override
  final Iterable<Type> types = const [
    AlumniDirectoryEntryDto,
    _$AlumniDirectoryEntryDto,
  ];

  @override
  final String wireName = r'AlumniDirectoryEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniDirectoryEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profileId';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(String),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniDirectoryEntryDto object, {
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
    required AlumniDirectoryEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profileId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileId = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(String),
                    ]),
                  )
                  as BuiltMap<String, String?>;
          result.fields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniDirectoryEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniDirectoryEntryDtoBuilder();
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
