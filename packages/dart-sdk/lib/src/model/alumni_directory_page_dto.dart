//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_directory_entry_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_directory_page_dto.g.dart';

/// AlumniDirectoryPageDto
///
/// Properties:
/// * [data]
/// * [disclosed] - False whenever the disclosure policy suppresses the result
/// * [nextCursor]
@BuiltValue()
abstract class AlumniDirectoryPageDto
    implements Built<AlumniDirectoryPageDto, AlumniDirectoryPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<AlumniDirectoryEntryDto> get data;

  /// False whenever the disclosure policy suppresses the result
  @BuiltValueField(wireName: r'disclosed')
  bool get disclosed;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  AlumniDirectoryPageDto._();

  factory AlumniDirectoryPageDto([
    void updates(AlumniDirectoryPageDtoBuilder b),
  ]) = _$AlumniDirectoryPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniDirectoryPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniDirectoryPageDto> get serializer =>
      _$AlumniDirectoryPageDtoSerializer();
}

class _$AlumniDirectoryPageDtoSerializer
    implements PrimitiveSerializer<AlumniDirectoryPageDto> {
  @override
  final Iterable<Type> types = const [
    AlumniDirectoryPageDto,
    _$AlumniDirectoryPageDto,
  ];

  @override
  final String wireName = r'AlumniDirectoryPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniDirectoryPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniDirectoryEntryDto),
      ]),
    );
    yield r'disclosed';
    yield serializers.serialize(
      object.disclosed,
      specifiedType: const FullType(bool),
    );
    if (object.nextCursor != null) {
      yield r'nextCursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniDirectoryPageDto object, {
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
    required AlumniDirectoryPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniDirectoryEntryDto),
                    ]),
                  )
                  as BuiltList<AlumniDirectoryEntryDto>;
          result.data.replace(valueDes);
          break;
        case r'disclosed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.disclosed = valueDes;
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniDirectoryPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniDirectoryPageDtoBuilder();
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
