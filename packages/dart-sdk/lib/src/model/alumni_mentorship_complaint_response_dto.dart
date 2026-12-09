//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_complaint_response_dto.g.dart';

/// AlumniMentorshipComplaintResponseDto
///
/// Properties:
/// * [id]
/// * [routedTo] - Routing target (database default SAFEGUARDING)
/// * [state]
@BuiltValue()
abstract class AlumniMentorshipComplaintResponseDto
    implements
        Built<
          AlumniMentorshipComplaintResponseDto,
          AlumniMentorshipComplaintResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Routing target (database default SAFEGUARDING)
  @BuiltValueField(wireName: r'routed_to')
  String get routedTo;

  @BuiltValueField(wireName: r'state')
  String get state;

  AlumniMentorshipComplaintResponseDto._();

  factory AlumniMentorshipComplaintResponseDto([
    void updates(AlumniMentorshipComplaintResponseDtoBuilder b),
  ]) = _$AlumniMentorshipComplaintResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipComplaintResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipComplaintResponseDto> get serializer =>
      _$AlumniMentorshipComplaintResponseDtoSerializer();
}

class _$AlumniMentorshipComplaintResponseDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipComplaintResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipComplaintResponseDto,
    _$AlumniMentorshipComplaintResponseDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipComplaintResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipComplaintResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'routed_to';
    yield serializers.serialize(
      object.routedTo,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipComplaintResponseDto object, {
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
    required AlumniMentorshipComplaintResponseDtoBuilder result,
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
        case r'routed_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routedTo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipComplaintResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipComplaintResponseDtoBuilder();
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
