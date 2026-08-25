//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'end_impersonation_dto.g.dart';

/// EndImpersonationDto
///
/// Properties:
/// * [notes]
@BuiltValue()
abstract class EndImpersonationDto
    implements Built<EndImpersonationDto, EndImpersonationDtoBuilder> {
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  EndImpersonationDto._();

  factory EndImpersonationDto([void updates(EndImpersonationDtoBuilder b)]) =
      _$EndImpersonationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EndImpersonationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EndImpersonationDto> get serializer =>
      _$EndImpersonationDtoSerializer();
}

class _$EndImpersonationDtoSerializer
    implements PrimitiveSerializer<EndImpersonationDto> {
  @override
  final Iterable<Type> types = const [
    EndImpersonationDto,
    _$EndImpersonationDto,
  ];

  @override
  final String wireName = r'EndImpersonationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EndImpersonationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    EndImpersonationDto object, {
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
    required EndImpersonationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  EndImpersonationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EndImpersonationDtoBuilder();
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
