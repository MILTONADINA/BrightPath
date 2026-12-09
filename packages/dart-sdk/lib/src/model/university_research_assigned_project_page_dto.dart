//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_research_assigned_project_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_assigned_project_page_dto.g.dart';

/// UniversityResearchAssignedProjectPageDto
///
/// Properties:
/// * [items]
/// * [limit]
/// * [nextCursor] - Pass as cursor for the next page; NULL on the last page
@BuiltValue()
abstract class UniversityResearchAssignedProjectPageDto
    implements
        Built<
          UniversityResearchAssignedProjectPageDto,
          UniversityResearchAssignedProjectPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<UniversityResearchAssignedProjectViewDto> get items;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  /// Pass as cursor for the next page; NULL on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  UniversityResearchAssignedProjectPageDto._();

  factory UniversityResearchAssignedProjectPageDto([
    void updates(UniversityResearchAssignedProjectPageDtoBuilder b),
  ]) = _$UniversityResearchAssignedProjectPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchAssignedProjectPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchAssignedProjectPageDto> get serializer =>
      _$UniversityResearchAssignedProjectPageDtoSerializer();
}

class _$UniversityResearchAssignedProjectPageDtoSerializer
    implements PrimitiveSerializer<UniversityResearchAssignedProjectPageDto> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchAssignedProjectPageDto,
    _$UniversityResearchAssignedProjectPageDto,
  ];

  @override
  final String wireName = r'UniversityResearchAssignedProjectPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchAssignedProjectPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityResearchAssignedProjectViewDto),
      ]),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchAssignedProjectPageDto object, {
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
    required UniversityResearchAssignedProjectPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityResearchAssignedProjectViewDto),
                    ]),
                  )
                  as BuiltList<UniversityResearchAssignedProjectViewDto>;
          result.items.replace(valueDes);
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'next_cursor':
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
  UniversityResearchAssignedProjectPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchAssignedProjectPageDtoBuilder();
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
