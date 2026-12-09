//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'markable_attendance_classes_meta_dto.g.dart';

/// MarkableAttendanceClassesMetaDto
///
/// Properties:
/// * [page]
/// * [limit]
/// * [hasMore]
/// * [nextCursor] - Cursor of the next page; null when no more pages exist.
@BuiltValue()
abstract class MarkableAttendanceClassesMetaDto
    implements
        Built<
          MarkableAttendanceClassesMetaDto,
          MarkableAttendanceClassesMetaDtoBuilder
        > {
  @BuiltValueField(wireName: r'page')
  num get page;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// Cursor of the next page; null when no more pages exist.
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  MarkableAttendanceClassesMetaDto._();

  factory MarkableAttendanceClassesMetaDto([
    void updates(MarkableAttendanceClassesMetaDtoBuilder b),
  ]) = _$MarkableAttendanceClassesMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MarkableAttendanceClassesMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MarkableAttendanceClassesMetaDto> get serializer =>
      _$MarkableAttendanceClassesMetaDtoSerializer();
}

class _$MarkableAttendanceClassesMetaDtoSerializer
    implements PrimitiveSerializer<MarkableAttendanceClassesMetaDto> {
  @override
  final Iterable<Type> types = const [
    MarkableAttendanceClassesMetaDto,
    _$MarkableAttendanceClassesMetaDto,
  ];

  @override
  final String wireName = r'MarkableAttendanceClassesMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MarkableAttendanceClassesMetaDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'page';
    yield serializers.serialize(
      object.page,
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
    yield r'nextCursor';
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
    MarkableAttendanceClassesMetaDto object, {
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
    required MarkableAttendanceClassesMetaDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'page':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.page = valueDes;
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
  MarkableAttendanceClassesMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MarkableAttendanceClassesMetaDtoBuilder();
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
