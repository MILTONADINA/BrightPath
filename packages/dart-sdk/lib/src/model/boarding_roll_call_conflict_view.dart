//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/boarding_roll_call_mark_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_roll_call_conflict_view.g.dart';

/// BoardingRollCallConflictView
///
/// Properties:
/// * [id]
/// * [baseVersion]
/// * [submittedBy]
/// * [submittedAt]
/// * [entries]
@BuiltValue()
abstract class BoardingRollCallConflictView
    implements
        Built<
          BoardingRollCallConflictView,
          BoardingRollCallConflictViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'base_version')
  int get baseVersion;

  @BuiltValueField(wireName: r'submitted_by')
  String get submittedBy;

  @BuiltValueField(wireName: r'submitted_at')
  DateTime get submittedAt;

  @BuiltValueField(wireName: r'entries')
  BuiltList<BoardingRollCallMarkView> get entries;

  BoardingRollCallConflictView._();

  factory BoardingRollCallConflictView([
    void updates(BoardingRollCallConflictViewBuilder b),
  ]) = _$BoardingRollCallConflictView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingRollCallConflictViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingRollCallConflictView> get serializer =>
      _$BoardingRollCallConflictViewSerializer();
}

class _$BoardingRollCallConflictViewSerializer
    implements PrimitiveSerializer<BoardingRollCallConflictView> {
  @override
  final Iterable<Type> types = const [
    BoardingRollCallConflictView,
    _$BoardingRollCallConflictView,
  ];

  @override
  final String wireName = r'BoardingRollCallConflictView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingRollCallConflictView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(int),
    );
    yield r'submitted_by';
    yield serializers.serialize(
      object.submittedBy,
      specifiedType: const FullType(String),
    );
    yield r'submitted_at';
    yield serializers.serialize(
      object.submittedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [
        FullType(BoardingRollCallMarkView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingRollCallConflictView object, {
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
    required BoardingRollCallConflictViewBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.baseVersion = valueDes;
          break;
        case r'submitted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.submittedBy = valueDes;
          break;
        case r'submitted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.submittedAt = valueDes;
          break;
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BoardingRollCallMarkView),
                    ]),
                  )
                  as BuiltList<BoardingRollCallMarkView>;
          result.entries.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingRollCallConflictView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingRollCallConflictViewBuilder();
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
