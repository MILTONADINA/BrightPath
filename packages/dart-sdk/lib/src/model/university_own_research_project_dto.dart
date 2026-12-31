//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_own_research_project_dto.g.dart';

/// UniversityOwnResearchProjectDto
///
/// Properties:
/// * [id]
/// * [title]
/// * [status]
@BuiltValue()
abstract class UniversityOwnResearchProjectDto
    implements
        Built<UniversityOwnResearchProjectDto,
            UniversityOwnResearchProjectDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'status')
  String? get status;

  UniversityOwnResearchProjectDto._();

  factory UniversityOwnResearchProjectDto(
          [void updates(UniversityOwnResearchProjectDtoBuilder b)]) =
      _$UniversityOwnResearchProjectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityOwnResearchProjectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityOwnResearchProjectDto> get serializer =>
      _$UniversityOwnResearchProjectDtoSerializer();
}

class _$UniversityOwnResearchProjectDtoSerializer
    implements PrimitiveSerializer<UniversityOwnResearchProjectDto> {
  @override
  final Iterable<Type> types = const [
    UniversityOwnResearchProjectDto,
    _$UniversityOwnResearchProjectDto
  ];

  @override
  final String wireName = r'UniversityOwnResearchProjectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityOwnResearchProjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityOwnResearchProjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UniversityOwnResearchProjectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityOwnResearchProjectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityOwnResearchProjectDtoBuilder();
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
