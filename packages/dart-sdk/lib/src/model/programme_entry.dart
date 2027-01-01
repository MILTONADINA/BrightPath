//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'programme_entry.g.dart';

/// ProgrammeEntry
///
/// Properties:
/// * [caseId]
/// * [enrolmentId]
/// * [admissionNumber]
/// * [learnerRef]
/// * [learner]
/// * [programme]
/// * [refusal]
@BuiltValue()
abstract class ProgrammeEntry
    implements Built<ProgrammeEntry, ProgrammeEntryBuilder> {
  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'enrolment_id')
  String? get enrolmentId;

  @BuiltValueField(wireName: r'admission_number')
  String? get admissionNumber;

  @BuiltValueField(wireName: r'learner_ref')
  String? get learnerRef;

  @BuiltValueField(wireName: r'learner')
  String? get learner;

  @BuiltValueField(wireName: r'programme')
  String? get programme;

  @BuiltValueField(wireName: r'refusal')
  String? get refusal;

  ProgrammeEntry._();

  factory ProgrammeEntry([void updates(ProgrammeEntryBuilder b)]) =
      _$ProgrammeEntry;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgrammeEntryBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgrammeEntry> get serializer =>
      _$ProgrammeEntrySerializer();
}

class _$ProgrammeEntrySerializer
    implements PrimitiveSerializer<ProgrammeEntry> {
  @override
  final Iterable<Type> types = const [ProgrammeEntry, _$ProgrammeEntry];

  @override
  final String wireName = r'ProgrammeEntry';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgrammeEntry object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'enrolment_id';
    yield object.enrolmentId == null
        ? null
        : serializers.serialize(
            object.enrolmentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'admission_number';
    yield object.admissionNumber == null
        ? null
        : serializers.serialize(
            object.admissionNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'learner_ref';
    yield object.learnerRef == null
        ? null
        : serializers.serialize(
            object.learnerRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'learner';
    yield object.learner == null
        ? null
        : serializers.serialize(
            object.learner,
            specifiedType: const FullType.nullable(String),
          );
    yield r'programme';
    yield object.programme == null
        ? null
        : serializers.serialize(
            object.programme,
            specifiedType: const FullType.nullable(String),
          );
    yield r'refusal';
    yield object.refusal == null
        ? null
        : serializers.serialize(
            object.refusal,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgrammeEntry object, {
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
    required ProgrammeEntryBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'case_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.caseId = valueDes;
          break;
        case r'enrolment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.enrolmentId = valueDes;
          break;
        case r'admission_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.admissionNumber = valueDes;
          break;
        case r'learner_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.learnerRef = valueDes;
          break;
        case r'learner':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.learner = valueDes;
          break;
        case r'programme':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.programme = valueDes;
          break;
        case r'refusal':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.refusal = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgrammeEntry deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgrammeEntryBuilder();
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
