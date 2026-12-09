//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_grades_detailed_meta_dto.g.dart';

/// StudentGradesDetailedMetaDto
///
/// Properties:
/// * [total]
/// * [limit]
/// * [hasMore]
/// * [page] - Offset pagination only.
/// * [nextCursor] - Keyset pagination only; null on the last page.
@BuiltValue()
abstract class StudentGradesDetailedMetaDto
    implements
        Built<
          StudentGradesDetailedMetaDto,
          StudentGradesDetailedMetaDtoBuilder
        > {
  @BuiltValueField(wireName: r'total')
  num get total;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// Offset pagination only.
  @BuiltValueField(wireName: r'page')
  num? get page;

  /// Keyset pagination only; null on the last page.
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  StudentGradesDetailedMetaDto._();

  factory StudentGradesDetailedMetaDto([
    void updates(StudentGradesDetailedMetaDtoBuilder b),
  ]) = _$StudentGradesDetailedMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentGradesDetailedMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentGradesDetailedMetaDto> get serializer =>
      _$StudentGradesDetailedMetaDtoSerializer();
}

class _$StudentGradesDetailedMetaDtoSerializer
    implements PrimitiveSerializer<StudentGradesDetailedMetaDto> {
  @override
  final Iterable<Type> types = const [
    StudentGradesDetailedMetaDto,
    _$StudentGradesDetailedMetaDto,
  ];

  @override
  final String wireName = r'StudentGradesDetailedMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentGradesDetailedMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(num),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    if (object.page != null) {
      yield r'page';
      yield serializers.serialize(
        object.page,
        specifiedType: const FullType(num),
      );
    }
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
    StudentGradesDetailedMetaDto object, {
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
    required StudentGradesDetailedMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'total':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.total = valueDes;
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'page':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.page = valueDes;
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
  StudentGradesDetailedMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentGradesDetailedMetaDtoBuilder();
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
