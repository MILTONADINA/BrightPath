//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_structure_assignment_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_structure_assignment_page_dto.g.dart';

/// AcademicStructureAssignmentPageDto
///
/// Properties:
/// * [items]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class AcademicStructureAssignmentPageDto
    implements
        Built<
          AcademicStructureAssignmentPageDto,
          AcademicStructureAssignmentPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AcademicStructureAssignmentDto> get items;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AcademicStructureAssignmentPageDto._();

  factory AcademicStructureAssignmentPageDto([
    void updates(AcademicStructureAssignmentPageDtoBuilder b),
  ]) = _$AcademicStructureAssignmentPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStructureAssignmentPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStructureAssignmentPageDto> get serializer =>
      _$AcademicStructureAssignmentPageDtoSerializer();
}

class _$AcademicStructureAssignmentPageDtoSerializer
    implements PrimitiveSerializer<AcademicStructureAssignmentPageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStructureAssignmentPageDto,
    _$AcademicStructureAssignmentPageDto,
  ];

  @override
  final String wireName = r'AcademicStructureAssignmentPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStructureAssignmentPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicStructureAssignmentDto),
      ]),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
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
    AcademicStructureAssignmentPageDto object, {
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
    required AcademicStructureAssignmentPageDtoBuilder result,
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
                      FullType(AcademicStructureAssignmentDto),
                    ]),
                  )
                  as BuiltList<AcademicStructureAssignmentDto>;
          result.items.replace(valueDes);
          break;
        case r'has_more':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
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
  AcademicStructureAssignmentPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStructureAssignmentPageDtoBuilder();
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
