//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_counseling_session_dto.g.dart';

/// UpdateCounselingSessionDto
///
/// Properties:
/// * [sessionType] - Session type
/// * [sessionDate] - Session date
/// * [notes] - Session notes
/// * [recommendations] - Recommendations
/// * [reason] - Reason
/// * [status] - Status
@BuiltValue()
abstract class UpdateCounselingSessionDto
    implements
        Built<UpdateCounselingSessionDto, UpdateCounselingSessionDtoBuilder> {
  /// Session type
  @BuiltValueField(wireName: r'session_type')
  String? get sessionType;

  /// Session date
  @BuiltValueField(wireName: r'session_date')
  String? get sessionDate;

  /// Session notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Recommendations
  @BuiltValueField(wireName: r'recommendations')
  String? get recommendations;

  /// Reason
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  UpdateCounselingSessionDto._();

  factory UpdateCounselingSessionDto([
    void updates(UpdateCounselingSessionDtoBuilder b),
  ]) = _$UpdateCounselingSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateCounselingSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateCounselingSessionDto> get serializer =>
      _$UpdateCounselingSessionDtoSerializer();
}

class _$UpdateCounselingSessionDtoSerializer
    implements PrimitiveSerializer<UpdateCounselingSessionDto> {
  @override
  final Iterable<Type> types = const [
    UpdateCounselingSessionDto,
    _$UpdateCounselingSessionDto,
  ];

  @override
  final String wireName = r'UpdateCounselingSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateCounselingSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.sessionType != null) {
      yield r'session_type';
      yield serializers.serialize(
        object.sessionType,
        specifiedType: const FullType(String),
      );
    }
    if (object.sessionDate != null) {
      yield r'session_date';
      yield serializers.serialize(
        object.sessionDate,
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
    if (object.recommendations != null) {
      yield r'recommendations';
      yield serializers.serialize(
        object.recommendations,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateCounselingSessionDto object, {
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
    required UpdateCounselingSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'session_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionType = valueDes;
          break;
        case r'session_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionDate = valueDes;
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
        case r'recommendations':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recommendations = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateCounselingSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateCounselingSessionDtoBuilder();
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
