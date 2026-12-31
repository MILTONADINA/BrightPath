//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_assignment_ending_view.g.dart';

/// EmploymentAssignmentEndingView
///
/// Properties:
/// * [effectiveAt] - Calendar date column, serialized as midnight UTC
/// * [recordedBy]
/// * [recordedAt]
@BuiltValue()
abstract class EmploymentAssignmentEndingView
    implements
        Built<EmploymentAssignmentEndingView,
            EmploymentAssignmentEndingViewBuilder> {
  /// Calendar date column, serialized as midnight UTC
  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  EmploymentAssignmentEndingView._();

  factory EmploymentAssignmentEndingView(
          [void updates(EmploymentAssignmentEndingViewBuilder b)]) =
      _$EmploymentAssignmentEndingView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentAssignmentEndingViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentAssignmentEndingView> get serializer =>
      _$EmploymentAssignmentEndingViewSerializer();
}

class _$EmploymentAssignmentEndingViewSerializer
    implements PrimitiveSerializer<EmploymentAssignmentEndingView> {
  @override
  final Iterable<Type> types = const [
    EmploymentAssignmentEndingView,
    _$EmploymentAssignmentEndingView
  ];

  @override
  final String wireName = r'EmploymentAssignmentEndingView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentAssignmentEndingView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentAssignmentEndingView object, {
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
    required EmploymentAssignmentEndingViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'effective_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'recorded_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordedBy = valueDes;
          break;
        case r'recorded_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentAssignmentEndingView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentAssignmentEndingViewBuilder();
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
