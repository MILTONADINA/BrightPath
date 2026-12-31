//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_assignment_ending_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_assignment_view.g.dart';

/// EmploymentAssignmentView
///
/// Properties:
/// * [id]
/// * [kind]
/// * [targetId]
/// * [effectiveFrom] - Calendar date column, serialized as midnight UTC
/// * [effectiveTo] - Calendar date column, serialized as midnight UTC
/// * [ending] - Present once an ending is recorded; it may be in the future. Absent means open.
@BuiltValue()
abstract class EmploymentAssignmentView
    implements
        Built<EmploymentAssignmentView, EmploymentAssignmentViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'target_id')
  String? get targetId;

  /// Calendar date column, serialized as midnight UTC
  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  /// Calendar date column, serialized as midnight UTC
  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  /// Present once an ending is recorded; it may be in the future. Absent means open.
  @BuiltValueField(wireName: r'ending')
  EmploymentAssignmentEndingView? get ending;

  EmploymentAssignmentView._();

  factory EmploymentAssignmentView(
          [void updates(EmploymentAssignmentViewBuilder b)]) =
      _$EmploymentAssignmentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentAssignmentViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentAssignmentView> get serializer =>
      _$EmploymentAssignmentViewSerializer();
}

class _$EmploymentAssignmentViewSerializer
    implements PrimitiveSerializer<EmploymentAssignmentView> {
  @override
  final Iterable<Type> types = const [
    EmploymentAssignmentView,
    _$EmploymentAssignmentView
  ];

  @override
  final String wireName = r'EmploymentAssignmentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentAssignmentView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'target_id';
    yield object.targetId == null
        ? null
        : serializers.serialize(
            object.targetId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    if (object.ending != null) {
      yield r'ending';
      yield serializers.serialize(
        object.ending,
        specifiedType: const FullType(EmploymentAssignmentEndingView),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentAssignmentView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentAssignmentViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.kind = valueDes;
          break;
        case r'target_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.targetId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'ending':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EmploymentAssignmentEndingView),
          ) as EmploymentAssignmentEndingView;
          result.ending.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentAssignmentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentAssignmentViewBuilder();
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
