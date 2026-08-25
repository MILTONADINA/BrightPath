//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_exeat_request_dto.g.dart';

/// CreateExeatRequestDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [leaveStart] - Leave start date/time
/// * [leaveEnd] - Leave end date/time
/// * [reason] - Reason for leave request
/// * [destination] - Destination
/// * [guardianContact] - Guardian contact information
/// * [pickupPersonName] - Name of pickup person
/// * [pickupPersonRelationship] - Relationship of pickup person
/// * [pickupPersonPhone] - Phone number of pickup person
/// * [notes] - Additional notes
@BuiltValue()
abstract class CreateExeatRequestDto
    implements Built<CreateExeatRequestDto, CreateExeatRequestDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Leave start date/time
  @BuiltValueField(wireName: r'leave_start')
  String get leaveStart;

  /// Leave end date/time
  @BuiltValueField(wireName: r'leave_end')
  String get leaveEnd;

  /// Reason for leave request
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Destination
  @BuiltValueField(wireName: r'destination')
  String? get destination;

  /// Guardian contact information
  @BuiltValueField(wireName: r'guardian_contact')
  String? get guardianContact;

  /// Name of pickup person
  @BuiltValueField(wireName: r'pickup_person_name')
  String? get pickupPersonName;

  /// Relationship of pickup person
  @BuiltValueField(wireName: r'pickup_person_relationship')
  String? get pickupPersonRelationship;

  /// Phone number of pickup person
  @BuiltValueField(wireName: r'pickup_person_phone')
  String? get pickupPersonPhone;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateExeatRequestDto._();

  factory CreateExeatRequestDto([
    void updates(CreateExeatRequestDtoBuilder b),
  ]) = _$CreateExeatRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExeatRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExeatRequestDto> get serializer =>
      _$CreateExeatRequestDtoSerializer();
}

class _$CreateExeatRequestDtoSerializer
    implements PrimitiveSerializer<CreateExeatRequestDto> {
  @override
  final Iterable<Type> types = const [
    CreateExeatRequestDto,
    _$CreateExeatRequestDto,
  ];

  @override
  final String wireName = r'CreateExeatRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExeatRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'leave_start';
    yield serializers.serialize(
      object.leaveStart,
      specifiedType: const FullType(String),
    );
    yield r'leave_end';
    yield serializers.serialize(
      object.leaveEnd,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.destination != null) {
      yield r'destination';
      yield serializers.serialize(
        object.destination,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianContact != null) {
      yield r'guardian_contact';
      yield serializers.serialize(
        object.guardianContact,
        specifiedType: const FullType(String),
      );
    }
    if (object.pickupPersonName != null) {
      yield r'pickup_person_name';
      yield serializers.serialize(
        object.pickupPersonName,
        specifiedType: const FullType(String),
      );
    }
    if (object.pickupPersonRelationship != null) {
      yield r'pickup_person_relationship';
      yield serializers.serialize(
        object.pickupPersonRelationship,
        specifiedType: const FullType(String),
      );
    }
    if (object.pickupPersonPhone != null) {
      yield r'pickup_person_phone';
      yield serializers.serialize(
        object.pickupPersonPhone,
        specifiedType: const FullType(String),
      );
    }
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
    CreateExeatRequestDto object, {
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
    required CreateExeatRequestDtoBuilder result,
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
        case r'leave_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaveStart = valueDes;
          break;
        case r'leave_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leaveEnd = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'destination':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destination = valueDes;
          break;
        case r'guardian_contact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.guardianContact = valueDes;
          break;
        case r'pickup_person_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.pickupPersonName = valueDes;
          break;
        case r'pickup_person_relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.pickupPersonRelationship = valueDes;
          break;
        case r'pickup_person_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.pickupPersonPhone = valueDes;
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
  CreateExeatRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExeatRequestDtoBuilder();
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
