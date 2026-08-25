//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_asset_dto.g.dart';

/// AssignAssetDto
///
/// Properties:
/// * [assignedTo] - User ID to assign asset to
/// * [notes] - Assignment notes
@BuiltValue()
abstract class AssignAssetDto
    implements Built<AssignAssetDto, AssignAssetDtoBuilder> {
  /// User ID to assign asset to
  @BuiltValueField(wireName: r'assigned_to')
  String get assignedTo;

  /// Assignment notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  AssignAssetDto._();

  factory AssignAssetDto([void updates(AssignAssetDtoBuilder b)]) =
      _$AssignAssetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignAssetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignAssetDto> get serializer =>
      _$AssignAssetDtoSerializer();
}

class _$AssignAssetDtoSerializer
    implements PrimitiveSerializer<AssignAssetDto> {
  @override
  final Iterable<Type> types = const [AssignAssetDto, _$AssignAssetDto];

  @override
  final String wireName = r'AssignAssetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignAssetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assigned_to';
    yield serializers.serialize(
      object.assignedTo,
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
    AssignAssetDto object, {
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
    required AssignAssetDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assigned_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignedTo = valueDes;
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
  AssignAssetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignAssetDtoBuilder();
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
