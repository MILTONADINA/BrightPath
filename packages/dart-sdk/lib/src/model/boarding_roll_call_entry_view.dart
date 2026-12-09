//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_roll_call_entry_view.g.dart';

/// BoardingRollCallEntryView
///
/// Properties:
/// * [studentId]
/// * [status]
/// * [markedBy]
/// * [markedAt]
@BuiltValue()
abstract class BoardingRollCallEntryView
    implements
        Built<BoardingRollCallEntryView, BoardingRollCallEntryViewBuilder> {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'marked_by')
  String? get markedBy;

  @BuiltValueField(wireName: r'marked_at')
  DateTime? get markedAt;

  BoardingRollCallEntryView._();

  factory BoardingRollCallEntryView([
    void updates(BoardingRollCallEntryViewBuilder b),
  ]) = _$BoardingRollCallEntryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingRollCallEntryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingRollCallEntryView> get serializer =>
      _$BoardingRollCallEntryViewSerializer();
}

class _$BoardingRollCallEntryViewSerializer
    implements PrimitiveSerializer<BoardingRollCallEntryView> {
  @override
  final Iterable<Type> types = const [
    BoardingRollCallEntryView,
    _$BoardingRollCallEntryView,
  ];

  @override
  final String wireName = r'BoardingRollCallEntryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingRollCallEntryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'marked_by';
    yield object.markedBy == null
        ? null
        : serializers.serialize(
            object.markedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'marked_at';
    yield object.markedAt == null
        ? null
        : serializers.serialize(
            object.markedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingRollCallEntryView object, {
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
    required BoardingRollCallEntryViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'marked_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.markedBy = valueDes;
          break;
        case r'marked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.markedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingRollCallEntryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingRollCallEntryViewBuilder();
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
