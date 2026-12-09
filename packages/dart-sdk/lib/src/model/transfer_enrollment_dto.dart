//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transfer_enrollment_dto.g.dart';

/// TransferEnrollmentDto
///
/// Properties:
/// * [studentId]
/// * [fromClassId]
/// * [toClassId]
/// * [exitReason] - Reason the old placement is closed
/// * [transferDate] - Transfer date
@BuiltValue()
abstract class TransferEnrollmentDto
    implements Built<TransferEnrollmentDto, TransferEnrollmentDtoBuilder> {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'from_class_id')
  String get fromClassId;

  @BuiltValueField(wireName: r'to_class_id')
  String get toClassId;

  /// Reason the old placement is closed
  @BuiltValueField(wireName: r'exit_reason')
  String get exitReason;

  /// Transfer date
  @BuiltValueField(wireName: r'transfer_date')
  String? get transferDate;

  TransferEnrollmentDto._();

  factory TransferEnrollmentDto([
    void updates(TransferEnrollmentDtoBuilder b),
  ]) = _$TransferEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransferEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransferEnrollmentDto> get serializer =>
      _$TransferEnrollmentDtoSerializer();
}

class _$TransferEnrollmentDtoSerializer
    implements PrimitiveSerializer<TransferEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    TransferEnrollmentDto,
    _$TransferEnrollmentDto,
  ];

  @override
  final String wireName = r'TransferEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransferEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'from_class_id';
    yield serializers.serialize(
      object.fromClassId,
      specifiedType: const FullType(String),
    );
    yield r'to_class_id';
    yield serializers.serialize(
      object.toClassId,
      specifiedType: const FullType(String),
    );
    yield r'exit_reason';
    yield serializers.serialize(
      object.exitReason,
      specifiedType: const FullType(String),
    );
    if (object.transferDate != null) {
      yield r'transfer_date';
      yield serializers.serialize(
        object.transferDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TransferEnrollmentDto object, {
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
    required TransferEnrollmentDtoBuilder result,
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
        case r'from_class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fromClassId = valueDes;
          break;
        case r'to_class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toClassId = valueDes;
          break;
        case r'exit_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exitReason = valueDes;
          break;
        case r'transfer_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transferDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TransferEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransferEnrollmentDtoBuilder();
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
