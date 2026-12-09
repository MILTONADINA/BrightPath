//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_structure_assignment_holder_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_structure_assignment_holder_page_dto.g.dart';

/// AcademicStructureAssignmentHolderPageDto
///
/// Properties:
/// * [items]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class AcademicStructureAssignmentHolderPageDto
    implements
        Built<
          AcademicStructureAssignmentHolderPageDto,
          AcademicStructureAssignmentHolderPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AcademicStructureAssignmentHolderDto> get items;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  AcademicStructureAssignmentHolderPageDto._();

  factory AcademicStructureAssignmentHolderPageDto([
    void updates(AcademicStructureAssignmentHolderPageDtoBuilder b),
  ]) = _$AcademicStructureAssignmentHolderPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStructureAssignmentHolderPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStructureAssignmentHolderPageDto> get serializer =>
      _$AcademicStructureAssignmentHolderPageDtoSerializer();
}

class _$AcademicStructureAssignmentHolderPageDtoSerializer
    implements PrimitiveSerializer<AcademicStructureAssignmentHolderPageDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStructureAssignmentHolderPageDto,
    _$AcademicStructureAssignmentHolderPageDto,
  ];

  @override
  final String wireName = r'AcademicStructureAssignmentHolderPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStructureAssignmentHolderPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicStructureAssignmentHolderDto),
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
    AcademicStructureAssignmentHolderPageDto object, {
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
    required AcademicStructureAssignmentHolderPageDtoBuilder result,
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
                      FullType(AcademicStructureAssignmentHolderDto),
                    ]),
                  )
                  as BuiltList<AcademicStructureAssignmentHolderDto>;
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
  AcademicStructureAssignmentHolderPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStructureAssignmentHolderPageDtoBuilder();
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
