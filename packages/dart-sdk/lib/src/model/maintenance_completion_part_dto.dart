//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'maintenance_completion_part_dto.g.dart';

/// MaintenanceCompletionPartDto
///
/// Properties:
/// * [part_]
/// * [partRef]
/// * [quantity] - Exact decimal string
/// * [unit]
@BuiltValue()
abstract class MaintenanceCompletionPartDto
    implements
        Built<
          MaintenanceCompletionPartDto,
          MaintenanceCompletionPartDtoBuilder
        > {
  @BuiltValueField(wireName: r'part')
  String get part_;

  @BuiltValueField(wireName: r'partRef')
  String? get partRef;

  /// Exact decimal string
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  MaintenanceCompletionPartDto._();

  factory MaintenanceCompletionPartDto([
    void updates(MaintenanceCompletionPartDtoBuilder b),
  ]) = _$MaintenanceCompletionPartDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MaintenanceCompletionPartDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MaintenanceCompletionPartDto> get serializer =>
      _$MaintenanceCompletionPartDtoSerializer();
}

class _$MaintenanceCompletionPartDtoSerializer
    implements PrimitiveSerializer<MaintenanceCompletionPartDto> {
  @override
  final Iterable<Type> types = const [
    MaintenanceCompletionPartDto,
    _$MaintenanceCompletionPartDto,
  ];

  @override
  final String wireName = r'MaintenanceCompletionPartDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MaintenanceCompletionPartDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'part';
    yield serializers.serialize(
      object.part_,
      specifiedType: const FullType(String),
    );
    if (object.partRef != null) {
      yield r'partRef';
      yield serializers.serialize(
        object.partRef,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MaintenanceCompletionPartDto object, {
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
    required MaintenanceCompletionPartDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'part':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.part_ = valueDes;
          break;
        case r'partRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.partRef = valueDes;
          break;
        case r'quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quantity = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MaintenanceCompletionPartDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MaintenanceCompletionPartDtoBuilder();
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
