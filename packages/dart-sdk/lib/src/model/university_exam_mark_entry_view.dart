//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_mark_entry_view.g.dart';

/// UniversityExamMarkEntryView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [registrationId]
/// * [markVersion]
/// * [scriptPseudonym]
/// * [mark] - Decimal column, sent as a decimal string
/// * [graderUserId]
/// * [rubricRef]
/// * [examinedVersionRef]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class UniversityExamMarkEntryView
    implements
        Built<UniversityExamMarkEntryView, UniversityExamMarkEntryViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  @BuiltValueField(wireName: r'mark_version')
  int get markVersion;

  @BuiltValueField(wireName: r'script_pseudonym')
  String get scriptPseudonym;

  /// Decimal column, sent as a decimal string
  @BuiltValueField(wireName: r'mark')
  String get mark;

  @BuiltValueField(wireName: r'grader_user_id')
  String get graderUserId;

  @BuiltValueField(wireName: r'rubric_ref')
  String get rubricRef;

  @BuiltValueField(wireName: r'examined_version_ref')
  String get examinedVersionRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityExamMarkEntryView._();

  factory UniversityExamMarkEntryView([
    void updates(UniversityExamMarkEntryViewBuilder b),
  ]) = _$UniversityExamMarkEntryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamMarkEntryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamMarkEntryView> get serializer =>
      _$UniversityExamMarkEntryViewSerializer();
}

class _$UniversityExamMarkEntryViewSerializer
    implements PrimitiveSerializer<UniversityExamMarkEntryView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamMarkEntryView,
    _$UniversityExamMarkEntryView,
  ];

  @override
  final String wireName = r'UniversityExamMarkEntryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamMarkEntryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    yield r'mark_version';
    yield serializers.serialize(
      object.markVersion,
      specifiedType: const FullType(int),
    );
    yield r'script_pseudonym';
    yield serializers.serialize(
      object.scriptPseudonym,
      specifiedType: const FullType(String),
    );
    yield r'mark';
    yield serializers.serialize(
      object.mark,
      specifiedType: const FullType(String),
    );
    yield r'grader_user_id';
    yield serializers.serialize(
      object.graderUserId,
      specifiedType: const FullType(String),
    );
    yield r'rubric_ref';
    yield serializers.serialize(
      object.rubricRef,
      specifiedType: const FullType(String),
    );
    yield r'examined_version_ref';
    yield serializers.serialize(
      object.examinedVersionRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamMarkEntryView object, {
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
    required UniversityExamMarkEntryViewBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationId = valueDes;
          break;
        case r'mark_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.markVersion = valueDes;
          break;
        case r'script_pseudonym':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.scriptPseudonym = valueDes;
          break;
        case r'mark':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mark = valueDes;
          break;
        case r'grader_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.graderUserId = valueDes;
          break;
        case r'rubric_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rubricRef = valueDes;
          break;
        case r'examined_version_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examinedVersionRef = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamMarkEntryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamMarkEntryViewBuilder();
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
