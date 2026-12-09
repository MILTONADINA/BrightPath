//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/boarding_roll_call_conflict_view.dart';
import 'package:brightpath_api/src/model/boarding_roll_call_view.dart';
import 'package:brightpath_api/src/model/boarding_roll_call_entry_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_roll_call_read_view.g.dart';

/// BoardingRollCallReadView
///
/// Properties:
/// * [rollCall]
/// * [entries]
/// * [nextAfter] - Learner id to pass as `after` for the next page
/// * [conflictingSubmissions]
@BuiltValue()
abstract class BoardingRollCallReadView
    implements
        Built<BoardingRollCallReadView, BoardingRollCallReadViewBuilder> {
  @BuiltValueField(wireName: r'roll_call')
  BoardingRollCallView get rollCall;

  @BuiltValueField(wireName: r'entries')
  BuiltList<BoardingRollCallEntryView> get entries;

  /// Learner id to pass as `after` for the next page
  @BuiltValueField(wireName: r'next_after')
  String? get nextAfter;

  @BuiltValueField(wireName: r'conflicting_submissions')
  BuiltList<BoardingRollCallConflictView> get conflictingSubmissions;

  BoardingRollCallReadView._();

  factory BoardingRollCallReadView([
    void updates(BoardingRollCallReadViewBuilder b),
  ]) = _$BoardingRollCallReadView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingRollCallReadViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingRollCallReadView> get serializer =>
      _$BoardingRollCallReadViewSerializer();
}

class _$BoardingRollCallReadViewSerializer
    implements PrimitiveSerializer<BoardingRollCallReadView> {
  @override
  final Iterable<Type> types = const [
    BoardingRollCallReadView,
    _$BoardingRollCallReadView,
  ];

  @override
  final String wireName = r'BoardingRollCallReadView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingRollCallReadView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'roll_call';
    yield serializers.serialize(
      object.rollCall,
      specifiedType: const FullType(BoardingRollCallView),
    );
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [
        FullType(BoardingRollCallEntryView),
      ]),
    );
    yield r'next_after';
    yield object.nextAfter == null
        ? null
        : serializers.serialize(
            object.nextAfter,
            specifiedType: const FullType.nullable(String),
          );
    yield r'conflicting_submissions';
    yield serializers.serialize(
      object.conflictingSubmissions,
      specifiedType: const FullType(BuiltList, [
        FullType(BoardingRollCallConflictView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingRollCallReadView object, {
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
    required BoardingRollCallReadViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'roll_call':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BoardingRollCallView),
                  )
                  as BoardingRollCallView;
          result.rollCall.replace(valueDes);
          break;
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BoardingRollCallEntryView),
                    ]),
                  )
                  as BuiltList<BoardingRollCallEntryView>;
          result.entries.replace(valueDes);
          break;
        case r'next_after':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextAfter = valueDes;
          break;
        case r'conflicting_submissions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BoardingRollCallConflictView),
                    ]),
                  )
                  as BuiltList<BoardingRollCallConflictView>;
          result.conflictingSubmissions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingRollCallReadView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingRollCallReadViewBuilder();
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
