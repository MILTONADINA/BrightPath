//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_exam_session_dto.g.dart';

/// UpdateExamSessionDto
///
/// Properties:
/// * [name] - Session name
/// * [startDate] - Start date
/// * [endDate] - End date
/// * [status] - Status
@BuiltValue()
abstract class UpdateExamSessionDto
    implements Built<UpdateExamSessionDto, UpdateExamSessionDtoBuilder> {
  /// Session name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Start date
  @BuiltValueField(wireName: r'start_date')
  String? get startDate;

  /// End date
  @BuiltValueField(wireName: r'end_date')
  String? get endDate;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  UpdateExamSessionDto._();

  factory UpdateExamSessionDto([void updates(UpdateExamSessionDtoBuilder b)]) =
      _$UpdateExamSessionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateExamSessionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateExamSessionDto> get serializer =>
      _$UpdateExamSessionDtoSerializer();
}

class _$UpdateExamSessionDtoSerializer
    implements PrimitiveSerializer<UpdateExamSessionDto> {
  @override
  final Iterable<Type> types = const [
    UpdateExamSessionDto,
    _$UpdateExamSessionDto,
  ];

  @override
  final String wireName = r'UpdateExamSessionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateExamSessionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.startDate != null) {
      yield r'start_date';
      yield serializers.serialize(
        object.startDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.endDate != null) {
      yield r'end_date';
      yield serializers.serialize(
        object.endDate,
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
    UpdateExamSessionDto object, {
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
    required UpdateExamSessionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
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
  UpdateExamSessionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateExamSessionDtoBuilder();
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
