//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/employment_partition_row_view_payload.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_partition_row_view.g.dart';

/// EmploymentPartitionRowView
///
/// Properties:
/// * [id]
/// * [employmentId]
/// * [classification]
/// * [payload]
@BuiltValue()
abstract class EmploymentPartitionRowView
    implements
        Built<EmploymentPartitionRowView, EmploymentPartitionRowViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'employment_id')
  String get employmentId;

  @BuiltValueField(wireName: r'classification')
  String get classification;

  @BuiltValueField(wireName: r'payload')
  EmploymentPartitionRowViewPayload? get payload;

  EmploymentPartitionRowView._();

  factory EmploymentPartitionRowView([
    void updates(EmploymentPartitionRowViewBuilder b),
  ]) = _$EmploymentPartitionRowView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentPartitionRowViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentPartitionRowView> get serializer =>
      _$EmploymentPartitionRowViewSerializer();
}

class _$EmploymentPartitionRowViewSerializer
    implements PrimitiveSerializer<EmploymentPartitionRowView> {
  @override
  final Iterable<Type> types = const [
    EmploymentPartitionRowView,
    _$EmploymentPartitionRowView,
  ];

  @override
  final String wireName = r'EmploymentPartitionRowView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentPartitionRowView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'employment_id';
    yield serializers.serialize(
      object.employmentId,
      specifiedType: const FullType(String),
    );
    yield r'classification';
    yield serializers.serialize(
      object.classification,
      specifiedType: const FullType(String),
    );
    yield r'payload';
    yield object.payload == null
        ? null
        : serializers.serialize(
            object.payload,
            specifiedType: const FullType.nullable(
              EmploymentPartitionRowViewPayload,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentPartitionRowView object, {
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
    required EmploymentPartitionRowViewBuilder result,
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
        case r'employment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employmentId = valueDes;
          break;
        case r'classification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classification = valueDes;
          break;
        case r'payload':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      EmploymentPartitionRowViewPayload,
                    ),
                  )
                  as EmploymentPartitionRowViewPayload?;
          if (valueDes == null) continue;
          result.payload.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentPartitionRowView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentPartitionRowViewBuilder();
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
