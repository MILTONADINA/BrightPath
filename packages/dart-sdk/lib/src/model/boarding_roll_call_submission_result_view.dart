//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_roll_call_submission_result_view.g.dart';

/// BoardingRollCallSubmissionResultView
///
/// Properties:
/// * [id]
/// * [version]
/// * [submissionId]
/// * [outcome]
@BuiltValue()
abstract class BoardingRollCallSubmissionResultView
    implements
        Built<
          BoardingRollCallSubmissionResultView,
          BoardingRollCallSubmissionResultViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'submission_id')
  String get submissionId;

  @BuiltValueField(wireName: r'outcome')
  BoardingRollCallSubmissionResultViewOutcomeEnum get outcome;
  // enum outcomeEnum {  APPLIED,  };

  BoardingRollCallSubmissionResultView._();

  factory BoardingRollCallSubmissionResultView([
    void updates(BoardingRollCallSubmissionResultViewBuilder b),
  ]) = _$BoardingRollCallSubmissionResultView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingRollCallSubmissionResultViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingRollCallSubmissionResultView> get serializer =>
      _$BoardingRollCallSubmissionResultViewSerializer();
}

class _$BoardingRollCallSubmissionResultViewSerializer
    implements PrimitiveSerializer<BoardingRollCallSubmissionResultView> {
  @override
  final Iterable<Type> types = const [
    BoardingRollCallSubmissionResultView,
    _$BoardingRollCallSubmissionResultView,
  ];

  @override
  final String wireName = r'BoardingRollCallSubmissionResultView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingRollCallSubmissionResultView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'submission_id';
    yield serializers.serialize(
      object.submissionId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        BoardingRollCallSubmissionResultViewOutcomeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingRollCallSubmissionResultView object, {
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
    required BoardingRollCallSubmissionResultViewBuilder result,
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'submission_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.submissionId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BoardingRollCallSubmissionResultViewOutcomeEnum,
                    ),
                  )
                  as BoardingRollCallSubmissionResultViewOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingRollCallSubmissionResultView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingRollCallSubmissionResultViewBuilder();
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

class BoardingRollCallSubmissionResultViewOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPLIED')
  static const BoardingRollCallSubmissionResultViewOutcomeEnum APPLIED =
      _$boardingRollCallSubmissionResultViewOutcomeEnum_APPLIED;

  static Serializer<BoardingRollCallSubmissionResultViewOutcomeEnum>
  get serializer => _$boardingRollCallSubmissionResultViewOutcomeEnumSerializer;

  const BoardingRollCallSubmissionResultViewOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<BoardingRollCallSubmissionResultViewOutcomeEnum> get values =>
      _$boardingRollCallSubmissionResultViewOutcomeEnumValues;
  static BoardingRollCallSubmissionResultViewOutcomeEnum valueOf(String name) =>
      _$boardingRollCallSubmissionResultViewOutcomeEnumValueOf(name);
}
