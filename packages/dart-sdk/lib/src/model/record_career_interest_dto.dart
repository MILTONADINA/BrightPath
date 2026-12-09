//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_career_interest_dto.g.dart';

/// RecordCareerInterestDto
///
/// Properties:
/// * [studentId] - Student identifier
/// * [interest] - Career interest
/// * [notes] - Additional notes
@BuiltValue()
abstract class RecordCareerInterestDto
    implements Built<RecordCareerInterestDto, RecordCareerInterestDtoBuilder> {
  /// Student identifier
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Career interest
  @BuiltValueField(wireName: r'interest')
  String get interest;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  RecordCareerInterestDto._();

  factory RecordCareerInterestDto([
    void updates(RecordCareerInterestDtoBuilder b),
  ]) = _$RecordCareerInterestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordCareerInterestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordCareerInterestDto> get serializer =>
      _$RecordCareerInterestDtoSerializer();
}

class _$RecordCareerInterestDtoSerializer
    implements PrimitiveSerializer<RecordCareerInterestDto> {
  @override
  final Iterable<Type> types = const [
    RecordCareerInterestDto,
    _$RecordCareerInterestDto,
  ];

  @override
  final String wireName = r'RecordCareerInterestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordCareerInterestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'interest';
    yield serializers.serialize(
      object.interest,
      specifiedType: const FullType(String),
    );
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordCareerInterestDto object, {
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
    required RecordCareerInterestDtoBuilder result,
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
        case r'interest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.interest = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordCareerInterestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordCareerInterestDtoBuilder();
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
