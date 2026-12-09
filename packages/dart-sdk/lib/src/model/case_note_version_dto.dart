//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'case_note_version_dto.g.dart';

/// CaseNoteVersionDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [prevVersionId]
/// * [authorPrincipalId]
/// * [body]
/// * [createdAt]
@BuiltValue()
abstract class CaseNoteVersionDto
    implements Built<CaseNoteVersionDto, CaseNoteVersionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'prev_version_id')
  String? get prevVersionId;

  @BuiltValueField(wireName: r'author_principal_id')
  String get authorPrincipalId;

  @BuiltValueField(wireName: r'body')
  String get body;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  CaseNoteVersionDto._();

  factory CaseNoteVersionDto([void updates(CaseNoteVersionDtoBuilder b)]) =
      _$CaseNoteVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CaseNoteVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CaseNoteVersionDto> get serializer =>
      _$CaseNoteVersionDtoSerializer();
}

class _$CaseNoteVersionDtoSerializer
    implements PrimitiveSerializer<CaseNoteVersionDto> {
  @override
  final Iterable<Type> types = const [CaseNoteVersionDto, _$CaseNoteVersionDto];

  @override
  final String wireName = r'CaseNoteVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CaseNoteVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'prev_version_id';
    yield object.prevVersionId == null
        ? null
        : serializers.serialize(
            object.prevVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'author_principal_id';
    yield serializers.serialize(
      object.authorPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CaseNoteVersionDto object, {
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
    required CaseNoteVersionDtoBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'prev_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.prevVersionId = valueDes;
          break;
        case r'author_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorPrincipalId = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CaseNoteVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CaseNoteVersionDtoBuilder();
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
