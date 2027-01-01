//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_own_project_view_dto.g.dart';

/// UniversityResearchOwnProjectViewDto
///
/// Properties:
/// * [id]
/// * [title]
@BuiltValue()
abstract class UniversityResearchOwnProjectViewDto
    implements
        Built<UniversityResearchOwnProjectViewDto,
            UniversityResearchOwnProjectViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  UniversityResearchOwnProjectViewDto._();

  factory UniversityResearchOwnProjectViewDto(
          [void updates(UniversityResearchOwnProjectViewDtoBuilder b)]) =
      _$UniversityResearchOwnProjectViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchOwnProjectViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchOwnProjectViewDto> get serializer =>
      _$UniversityResearchOwnProjectViewDtoSerializer();
}

class _$UniversityResearchOwnProjectViewDtoSerializer
    implements PrimitiveSerializer<UniversityResearchOwnProjectViewDto> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchOwnProjectViewDto,
    _$UniversityResearchOwnProjectViewDto
  ];

  @override
  final String wireName = r'UniversityResearchOwnProjectViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchOwnProjectViewDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchOwnProjectViewDto object, {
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
    required UniversityResearchOwnProjectViewDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchOwnProjectViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchOwnProjectViewDtoBuilder();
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
