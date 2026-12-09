//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_event_model_transition_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_transition_list_response_dto.g.dart';

/// AlumniEventModelTransitionListResponseDto
///
/// Properties:
/// * [items]
@BuiltValue()
abstract class AlumniEventModelTransitionListResponseDto
    implements
        Built<
          AlumniEventModelTransitionListResponseDto,
          AlumniEventModelTransitionListResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<AlumniEventModelTransitionResponseDto> get items;

  AlumniEventModelTransitionListResponseDto._();

  factory AlumniEventModelTransitionListResponseDto([
    void updates(AlumniEventModelTransitionListResponseDtoBuilder b),
  ]) = _$AlumniEventModelTransitionListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelTransitionListResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelTransitionListResponseDto> get serializer =>
      _$AlumniEventModelTransitionListResponseDtoSerializer();
}

class _$AlumniEventModelTransitionListResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelTransitionListResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelTransitionListResponseDto,
    _$AlumniEventModelTransitionListResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelTransitionListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelTransitionListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniEventModelTransitionResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelTransitionListResponseDto object, {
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
    required AlumniEventModelTransitionListResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniEventModelTransitionResponseDto),
                    ]),
                  )
                  as BuiltList<AlumniEventModelTransitionResponseDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelTransitionListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelTransitionListResponseDtoBuilder();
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
