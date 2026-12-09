//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'complete_sanction_dto.g.dart';

/// CompleteSanctionDto
///
/// Properties:
/// * [notes] - Completion notes
@BuiltValue()
abstract class CompleteSanctionDto
    implements Built<CompleteSanctionDto, CompleteSanctionDtoBuilder> {
  /// Completion notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CompleteSanctionDto._();

  factory CompleteSanctionDto([void updates(CompleteSanctionDtoBuilder b)]) =
      _$CompleteSanctionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CompleteSanctionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CompleteSanctionDto> get serializer =>
      _$CompleteSanctionDtoSerializer();
}

class _$CompleteSanctionDtoSerializer
    implements PrimitiveSerializer<CompleteSanctionDto> {
  @override
  final Iterable<Type> types = const [
    CompleteSanctionDto,
    _$CompleteSanctionDto,
  ];

  @override
  final String wireName = r'CompleteSanctionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CompleteSanctionDto object, {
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
    CompleteSanctionDto object, {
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
    required CompleteSanctionDtoBuilder result,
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
  CompleteSanctionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CompleteSanctionDtoBuilder();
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
