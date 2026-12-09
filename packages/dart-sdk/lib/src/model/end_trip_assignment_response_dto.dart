//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/trip_assignment_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'end_trip_assignment_response_dto.g.dart';

/// EndTripAssignmentResponseDto
///
/// Properties:
/// * [assignment]
/// * [ended] - True when this call ended the seat, false when it had ended
@BuiltValue()
abstract class EndTripAssignmentResponseDto
    implements
        Built<
          EndTripAssignmentResponseDto,
          EndTripAssignmentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'assignment')
  TripAssignmentViewDto get assignment;

  /// True when this call ended the seat, false when it had ended
  @BuiltValueField(wireName: r'ended')
  bool get ended;

  EndTripAssignmentResponseDto._();

  factory EndTripAssignmentResponseDto([
    void updates(EndTripAssignmentResponseDtoBuilder b),
  ]) = _$EndTripAssignmentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EndTripAssignmentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EndTripAssignmentResponseDto> get serializer =>
      _$EndTripAssignmentResponseDtoSerializer();
}

class _$EndTripAssignmentResponseDtoSerializer
    implements PrimitiveSerializer<EndTripAssignmentResponseDto> {
  @override
  final Iterable<Type> types = const [
    EndTripAssignmentResponseDto,
    _$EndTripAssignmentResponseDto,
  ];

  @override
  final String wireName = r'EndTripAssignmentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EndTripAssignmentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assignment';
    yield serializers.serialize(
      object.assignment,
      specifiedType: const FullType(TripAssignmentViewDto),
    );
    yield r'ended';
    yield serializers.serialize(
      object.ended,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EndTripAssignmentResponseDto object, {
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
    required EndTripAssignmentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assignment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TripAssignmentViewDto),
                  )
                  as TripAssignmentViewDto;
          result.assignment.replace(valueDes);
          break;
        case r'ended':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.ended = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EndTripAssignmentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EndTripAssignmentResponseDtoBuilder();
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
