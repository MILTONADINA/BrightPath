//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/grade_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_grade_entry_dto.g.dart';

/// BulkGradeEntryDto
///
/// Properties:
/// * [grades] - Array of grade entries (max 100)
@BuiltValue()
abstract class BulkGradeEntryDto
    implements Built<BulkGradeEntryDto, BulkGradeEntryDtoBuilder> {
  /// Array of grade entries (max 100)
  @BuiltValueField(wireName: r'grades')
  BuiltList<GradeEntryDto> get grades;

  BulkGradeEntryDto._();

  factory BulkGradeEntryDto([void updates(BulkGradeEntryDtoBuilder b)]) =
      _$BulkGradeEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkGradeEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkGradeEntryDto> get serializer =>
      _$BulkGradeEntryDtoSerializer();
}

class _$BulkGradeEntryDtoSerializer
    implements PrimitiveSerializer<BulkGradeEntryDto> {
  @override
  final Iterable<Type> types = const [BulkGradeEntryDto, _$BulkGradeEntryDto];

  @override
  final String wireName = r'BulkGradeEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkGradeEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'grades';
    yield serializers.serialize(
      object.grades,
      specifiedType: const FullType(BuiltList, [FullType(GradeEntryDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkGradeEntryDto object, {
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
    required BulkGradeEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grades':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(GradeEntryDto),
                    ]),
                  )
                  as BuiltList<GradeEntryDto>;
          result.grades.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BulkGradeEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkGradeEntryDtoBuilder();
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
