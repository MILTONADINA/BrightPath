//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_prerequisite_record_view.g.dart';

/// EnrolmentPrerequisiteRecordView
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [learnerId]
/// * [prerequisiteKind]
/// * [authorizedAt]
/// * [consumed]
@BuiltValue()
abstract class EnrolmentPrerequisiteRecordView
    implements
        Built<
          EnrolmentPrerequisiteRecordView,
          EnrolmentPrerequisiteRecordViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'prerequisite_kind')
  String get prerequisiteKind;

  @BuiltValueField(wireName: r'authorized_at')
  DateTime get authorizedAt;

  @BuiltValueField(wireName: r'consumed')
  bool get consumed;

  EnrolmentPrerequisiteRecordView._();

  factory EnrolmentPrerequisiteRecordView([
    void updates(EnrolmentPrerequisiteRecordViewBuilder b),
  ]) = _$EnrolmentPrerequisiteRecordView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentPrerequisiteRecordViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentPrerequisiteRecordView> get serializer =>
      _$EnrolmentPrerequisiteRecordViewSerializer();
}

class _$EnrolmentPrerequisiteRecordViewSerializer
    implements PrimitiveSerializer<EnrolmentPrerequisiteRecordView> {
  @override
  final Iterable<Type> types = const [
    EnrolmentPrerequisiteRecordView,
    _$EnrolmentPrerequisiteRecordView,
  ];

  @override
  final String wireName = r'EnrolmentPrerequisiteRecordView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentPrerequisiteRecordView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'prerequisite_kind';
    yield serializers.serialize(
      object.prerequisiteKind,
      specifiedType: const FullType(String),
    );
    yield r'authorized_at';
    yield serializers.serialize(
      object.authorizedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'consumed';
    yield serializers.serialize(
      object.consumed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentPrerequisiteRecordView object, {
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
    required EnrolmentPrerequisiteRecordViewBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'prerequisite_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.prerequisiteKind = valueDes;
          break;
        case r'authorized_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.authorizedAt = valueDes;
          break;
        case r'consumed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.consumed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolmentPrerequisiteRecordView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentPrerequisiteRecordViewBuilder();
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
